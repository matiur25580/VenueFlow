import { createHmac, timingSafeEqual } from "node:crypto";
import { Router, type Request, type Response, type NextFunction } from "express";
import mongoose, { Schema, Types } from "mongoose";
import { z } from "zod";
import { env } from "../config/env.js";
import { canIndependentlyApprove, canTransitionIncidentCase } from "../services/incidentCasePolicy.js";

const Event = mongoose.model("VenueEvent");
const User = mongoose.model("VenueUser");
const Audit = mongoose.model("VenueAudit");
const Case = mongoose.models.VenueIncidentCase ?? mongoose.model("VenueIncidentCase", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, required: true },
  venueId: { type: Schema.Types.ObjectId, required: true },
  spaceName: { type: String, required: true, maxlength: 80 },
  category: { type: String, enum: ["safety", "security", "facility", "medical_assistance", "crowd", "equipment", "other"], required: true },
  severity: { type: String, enum: ["low", "medium", "high", "critical"], required: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, required: true, maxlength: 3000 },
  observedAt: { type: Date, required: true },
  immediateAction: { type: String, maxlength: 2000, default: "" },
  evidence: [{ reference: { type: String, required: true, maxlength: 240 }, description: { type: String, maxlength: 240, default: "" } }],
  status: { type: String, enum: ["reported", "assigned", "action_recorded", "review_pending", "resolved", "reopened"], default: "reported" },
  reportedBy: { type: Schema.Types.ObjectId, required: true },
  assignedTo: { type: Schema.Types.ObjectId },
  actionBy: { type: Schema.Types.ObjectId },
  actionAt: { type: Date },
  resolutionRationale: { type: String, maxlength: 2000 },
  reviewedBy: { type: Schema.Types.ObjectId },
  reviewedAt: { type: Date }
}, { timestamps: true, optimisticConcurrency: true }).index({ organizationId: 1, eventId: 1, status: 1, severity: 1, createdAt: -1 }));

const CaseEvent = mongoose.models.VenueIncidentCaseEvent ?? mongoose.model("VenueIncidentCaseEvent", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  caseId: { type: Schema.Types.ObjectId, required: true },
  actorId: { type: Schema.Types.ObjectId, required: true },
  type: { type: String, required: true },
  fromStatus: { type: String },
  toStatus: { type: String },
  details: { type: Schema.Types.Mixed, default: {} },
  occurredAt: { type: Date, default: Date.now }
}, { versionKey: false }).index({ organizationId: 1, caseId: 1, occurredAt: 1 }));

type Session = { userId: string; organizationId: string; role: string };
type Authed = Request & { session?: Session };
const router = Router();
const managers = ["owner", "admin", "venue_manager", "event_manager"];
router.use((req: Authed, res: Response, next: NextFunction) => {
  const value = req.header("authorization")?.replace(/^Bearer /, "");
  if (!value) { res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in is required" } }); return; }
  const [body, signature] = value.split(".");
  if (!body || !signature) { res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Invalid access token" } }); return; }
  const expected = createHmac("sha256", env.JWT_SECRET).update(body).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) { res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Invalid access token" } }); return; }
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as Session & { exp: number };
    if (data.exp < Date.now()) throw new Error("expired");
    req.session = { userId: data.userId, organizationId: data.organizationId, role: data.role };
    next();
  } catch { res.status(401).json({ error: { code: "EXPIRED_TOKEN", message: "Access token expired" } }); }
});
function fail(res: Response, status: number, code: string, message: string) { res.status(status).json({ error: { code, message } }); }
function manager(req: Authed) { return managers.includes(req.session!.role); }
async function audit(req: Authed, caseId: Types.ObjectId, type: string, fromStatus: string | undefined, toStatus: string | undefined, details: Record<string, unknown> = {}) {
  await Promise.all([
    CaseEvent.create({ organizationId: req.session!.organizationId, caseId, actorId: req.session!.userId, type, fromStatus, toStatus, details }),
    Audit.create({ organizationId: req.session!.organizationId, actorId: req.session!.userId, action: "event.incident_case." + type, resourceId: caseId, details: { fromStatus, toStatus, ...details } })
  ]);
}
async function getCase(req: Authed, id: string) {
  return Types.ObjectId.isValid(id) ? Case.findOne({ _id: id, organizationId: req.session!.organizationId }) : null;
}
router.get("/events/:eventId/incident-cases", async (req: Authed, res) => {
  if (!Types.ObjectId.isValid(String(req.params.eventId))) return fail(res, 400, "INVALID_EVENT_ID", "Event id is invalid");
  const event = await Event.findOne({ _id: req.params.eventId, organizationId: req.session!.organizationId });
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
  const pageSize = Math.max(1, Math.min(100, Number(req.query.pageSize) || 20));
  const filter: Record<string, unknown> = { organizationId: req.session!.organizationId, eventId: event._id };
  if (typeof req.query.status === "string" && ["reported", "assigned", "action_recorded", "review_pending", "resolved", "reopened"].includes(req.query.status)) filter.status = req.query.status;
  const [data, total] = await Promise.all([
    Case.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).populate("reportedBy assignedTo reviewedBy", "name role").lean(),
    Case.countDocuments(filter)
  ]);
  res.json({ data, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
});
router.get("/incident-cases/:id/events", async (req: Authed, res) => {
  const item = await getCase(req, String(req.params.id));
  if (!item) return fail(res, 404, "INCIDENT_CASE_NOT_FOUND", "Incident case not found");
  const events = await CaseEvent.find({ organizationId: req.session!.organizationId, caseId: item._id }).sort({ occurredAt: 1, _id: 1 }).limit(200).populate("actorId", "name role").lean();
  res.json({ data: events });
});
router.post("/events/:eventId/incident-cases", async (req: Authed, res) => {
  if (!Types.ObjectId.isValid(String(req.params.eventId))) return fail(res, 400, "INVALID_EVENT_ID", "Event id is invalid");
  const event = await Event.findOne({ _id: req.params.eventId, organizationId: req.session!.organizationId });
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  if (["completed", "cancelled"].includes(event.status)) return fail(res, 409, "EVENT_TERMINAL", "Cannot report an incident against a terminal event");
  const input = z.object({
    category: z.enum(["safety", "security", "facility", "medical_assistance", "crowd", "equipment", "other"]),
    severity: z.enum(["low", "medium", "high", "critical"]),
    title: z.string().trim().min(3).max(180),
    description: z.string().trim().min(8).max(3000),
    observedAt: z.coerce.date(),
    immediateAction: z.string().trim().max(2000).default(""),
    evidence: z.array(z.object({ reference: z.string().trim().min(3).max(240), description: z.string().trim().max(240).default("") })).max(10).default([])
  }).safeParse(req.body);
  if (!input.success) return fail(res, 400, "VALIDATION_ERROR", "Incident details are invalid");
  const venue = await mongoose.model("Venue").findOne({ _id: event.venueId, organizationId: req.session!.organizationId }).select("_id");
  if (!venue) return fail(res, 409, "EVENT_VENUE_INVALID", "Event venue is not available in this organization");
  const item = await Case.create({ ...input.data, organizationId: req.session!.organizationId, eventId: event._id, venueId: venue._id, spaceName: event.spaceName, reportedBy: req.session!.userId });
  await audit(req, item._id, "reported", undefined, "reported", { severity: item.severity, category: item.category });
  res.status(201).json({ data: item });
});
router.patch("/incident-cases/:id/assign", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Incident manager permissions are required");
  const item = await getCase(req, String(req.params.id));
  if (!item) return fail(res, 404, "INCIDENT_CASE_NOT_FOUND", "Incident case not found");
  const input = z.object({ assignedTo: z.string().regex(/^[a-f\d]{24}$/i) }).safeParse(req.body);
  if (!input.success) return fail(res, 400, "VALIDATION_ERROR", "A valid organization member is required");
  const member = await User.findOne({ _id: input.data.assignedTo, organizationId: req.session!.organizationId }).select("_id");
  if (!member) return fail(res, 400, "INVALID_ASSIGNEE", "Assignee must belong to this organization");
  if (!canTransitionIncidentCase(item.status, "assigned")) return fail(res, 409, "INVALID_TRANSITION", "Only reported or reopened cases can be assigned");
  const updated = await Case.findOneAndUpdate({ _id: item._id, organizationId: req.session!.organizationId, status: item.status }, { $set: { assignedTo: member._id, status: "assigned" } }, { new: true, runValidators: true });
  if (!updated) return fail(res, 409, "STALE_CASE", "Incident changed; refresh and retry");
  await audit(req, item._id, "assigned", item.status, "assigned", { assignedTo: String(member._id) });
  res.json({ data: updated });
});
router.patch("/incident-cases/:id/action", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Incident manager permissions are required");
  const input = z.object({ immediateAction: z.string().trim().min(5).max(2000) }).safeParse(req.body);
  if (!input.success) return fail(res, 400, "VALIDATION_ERROR", "Document the immediate action");
  const item = await getCase(req, String(req.params.id));
  if (!item) return fail(res, 404, "INCIDENT_CASE_NOT_FOUND", "Incident case not found");
  if (!canTransitionIncidentCase(item.status, "action_recorded")) return fail(res, 409, "INVALID_TRANSITION", "Only assigned cases can record action");
  const updated = await Case.findOneAndUpdate({ _id: item._id, organizationId: req.session!.organizationId, status: "assigned" }, { $set: { immediateAction: input.data.immediateAction, actionBy: req.session!.userId, actionAt: new Date(), status: "action_recorded" } }, { new: true });
  if (!updated) return fail(res, 409, "STALE_CASE", "Incident changed; refresh and retry");
  await audit(req, item._id, "action_recorded", "assigned", "action_recorded");
  res.json({ data: updated });
});
router.post("/incident-cases/:id/review-request", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Incident manager permissions are required");
  const item = await getCase(req, String(req.params.id));
  if (!item) return fail(res, 404, "INCIDENT_CASE_NOT_FOUND", "Incident case not found");
  if (!canTransitionIncidentCase(item.status, "review_pending")) return fail(res, 409, "INVALID_TRANSITION", "Record action before requesting review");
  const updated = await Case.findOneAndUpdate({ _id: item._id, organizationId: req.session!.organizationId, status: "action_recorded" }, { $set: { status: "review_pending" } }, { new: true });
  if (!updated) return fail(res, 409, "STALE_CASE", "Incident changed; refresh and retry");
  await audit(req, item._id, "review_requested", "action_recorded", "review_pending");
  res.json({ data: updated });
});
router.patch("/incident-cases/:id/decision", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Incident reviewer permissions are required");
  const input = z.object({ decision: z.enum(["approve", "rework"]), rationale: z.string().trim().min(8).max(2000) }).safeParse(req.body);
  if (!input.success) return fail(res, 400, "VALIDATION_ERROR", "A review decision and rationale are required");
  const item = await getCase(req, String(req.params.id));
  if (!item) return fail(res, 404, "INCIDENT_CASE_NOT_FOUND", "Incident case not found");
  if (!canTransitionIncidentCase(item.status, input.data.decision === "approve" ? "resolved" : "reopened")) return fail(res, 409, "INVALID_TRANSITION", "Only review-pending cases can be decided");
  if (!canIndependentlyApprove({ reviewerId: req.session!.userId, reporterId: String(item.reportedBy), actionOwnerId: item.actionBy ? String(item.actionBy) : undefined })) return fail(res, 403, "INDEPENDENT_REVIEW_REQUIRED", "Reporter and action owner cannot approve their own incident resolution");
  const target = input.data.decision === "approve" ? "resolved" : "reopened";
  const updated = await Case.findOneAndUpdate({ _id: item._id, organizationId: req.session!.organizationId, status: "review_pending" }, { $set: { status: target, resolutionRationale: input.data.rationale, reviewedBy: req.session!.userId, reviewedAt: new Date() } }, { new: true });
  if (!updated) return fail(res, 409, "STALE_CASE", "Incident changed; refresh and retry");
  await audit(req, item._id, input.data.decision, "review_pending", target, { rationale: input.data.rationale });
  res.json({ data: updated });
});
export const incidentCaseRouter = router;
