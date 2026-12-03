import { createHmac, timingSafeEqual } from "node:crypto";
import { Router, type Request, type Response, type NextFunction } from "express";
import mongoose, { Schema, Types } from "mongoose";
import { z } from "zod";
import { env } from "../config/env.js";
import { canCloseEvent, canTransitionCrew, canTransitionIncident, canTransitionTask } from "../services/eventDelivery.js";

const Event = mongoose.model("VenueEvent");
const User = mongoose.model("VenueUser");
const Audit = mongoose.model("VenueAudit");
const RunSheet = mongoose.models.VenueRunSheet ?? mongoose.model("VenueRunSheet", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, required: true },
  eventBrief: { type: String, required: true, maxlength: 4000 },
  venueNotes: { type: String, maxlength: 3000, default: "" },
  emergencyContact: { type: String, maxlength: 300, default: "" },
  timeline: [{ at: { type: Date, required: true }, activity: { type: String, required: true, maxlength: 240 }, location: { type: String, maxlength: 120, default: "" }, ownerId: { type: Schema.Types.ObjectId }, status: { type: String, enum: ["planned", "ready", "completed"], default: "planned" } }],
  updatedBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true, optimisticConcurrency: true }).index({ organizationId: 1, eventId: 1 }, { unique: true }));

const Crew = mongoose.models.VenueCrewAssignment ?? mongoose.model("VenueCrewAssignment", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, required: true },
  userId: { type: Schema.Types.ObjectId, required: true },
  duty: { type: String, required: true, trim: true, maxlength: 120 },
  shiftStartsAt: { type: Date, required: true },
  shiftEndsAt: { type: Date, required: true },
  status: { type: String, enum: ["invited", "confirmed", "checked_in", "checked_out", "cancelled"], default: "invited" },
  notes: { type: String, maxlength: 1000, default: "" },
  assignedBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true }).index({ organizationId: 1, eventId: 1, userId: 1 }, { unique: true }));

const Task = mongoose.models.VenueEventTask ?? mongoose.model("VenueEventTask", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, required: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, maxlength: 2000, default: "" },
  priority: { type: String, enum: ["low", "normal", "high", "critical"], default: "normal" },
  dueAt: { type: Date, required: true },
  assignedTo: { type: Schema.Types.ObjectId },
  status: { type: String, enum: ["planned", "in_progress", "blocked", "done", "cancelled"], default: "planned" },
  completionNotes: { type: String, maxlength: 2000 },
  completedAt: { type: Date },
  createdBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true }).index({ organizationId: 1, eventId: 1, status: 1 }));

const Incident = mongoose.models.VenueEventIncident ?? mongoose.model("VenueEventIncident", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, required: true },
  venueId: { type: Schema.Types.ObjectId },
  spaceName: { type: String, trim: true, maxlength: 80, default: "" },
  taskId: { type: Schema.Types.ObjectId },
  vendorAssignmentId: { type: Schema.Types.ObjectId },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, required: true, maxlength: 3000 },
  category: { type: String, enum: ["safety", "security", "facilities", "crowd_management", "technical", "vendor", "other"], default: "other" },
  severity: { type: String, enum: ["low", "medium", "high", "critical"], required: true },
  observedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ["reported", "assigned", "action_recorded", "review_pending", "resolved", "reopened", "open", "triaged", "closed"], default: "reported" },
  reportedBy: { type: Schema.Types.ObjectId, required: true },
  accountableOwnerId: { type: Schema.Types.ObjectId },
  assignedTo: { type: Schema.Types.ObjectId },
  immediateAction: { type: String, maxlength: 1500, default: "" },
  evidenceReferences: { type: [{ type: String, maxlength: 180 }], default: [] },
  resolutionNotes: { type: String, maxlength: 2000 },
  resolvedAt: { type: Date }
}, { timestamps: true, optimisticConcurrency: true }).index({ organizationId: 1, eventId: 1, status: 1 }).index({ organizationId: 1, severity: 1, observedAt: -1 }));

const Closeout = mongoose.models.VenueEventCloseout ?? mongoose.model("VenueEventCloseout", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, required: true },
  summary: { type: String, required: true, maxlength: 4000 },
  checklist: [{ key: { type: String, required: true }, label: { type: String, required: true }, complete: { type: Boolean, required: true }, notes: { type: String, maxlength: 500, default: "" } }],
  submittedBy: { type: Schema.Types.ObjectId, required: true },
  submittedAt: { type: Date, default: Date.now }
}, { timestamps: true }).index({ organizationId: 1, eventId: 1 }, { unique: true }));

type Session = { userId: string; organizationId: string; role: string };
type Authed = Request & { session?: Session };
const router = Router();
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
function manager(req: Authed) { return ["owner", "admin", "venue_manager", "event_manager"].includes(req.session!.role); }
async function getEvent(req: Authed, eventId: string) {
  if (!Types.ObjectId.isValid(eventId)) return null;
  return Event.findOne({ _id: eventId, organizationId: req.session!.organizationId });
}
async function audit(req: Authed, action: string, resourceId: Types.ObjectId, details: Record<string, unknown> = {}) {
  await Audit.create({ organizationId: req.session!.organizationId, actorId: req.session!.userId, action, resourceId, details });
}
async function activeMember(userId: string, organizationId: string) {
  return Types.ObjectId.isValid(userId) ? User.findOne({ _id: userId, organizationId }).select("_id name email role") : null;
}

router.get("/members", async (req: Authed, res) => {
  const members = await User.find({ organizationId: req.session!.organizationId }).select("_id name email role").sort({ name: 1 }).limit(200).lean();
  res.json({ data: members });
});

const runSheetInput = z.object({
  eventBrief: z.string().trim().min(10).max(4000),
  venueNotes: z.string().trim().max(3000).default(""),
  emergencyContact: z.string().trim().max(300).default(""),
  timeline: z.array(z.object({ at: z.coerce.date(), activity: z.string().trim().min(2).max(240), location: z.string().trim().max(120).default(""), ownerId: z.string().regex(/^[a-f\\d]{24}$/i).optional(), status: z.enum(["planned", "ready", "completed"]).default("planned") })).min(1).max(100)
});
router.get("/events/:eventId/run-sheet", async (req: Authed, res) => {
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  const sheet = await RunSheet.findOne({ organizationId: req.session!.organizationId, eventId: event._id }).populate("timeline.ownerId", "name email");
  if (!sheet) return fail(res, 404, "RUN_SHEET_NOT_FOUND", "No run sheet has been created for this event");
  res.json({ data: sheet });
});
router.put("/events/:eventId/run-sheet", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Event manager permissions are required");
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  if (["completed", "cancelled"].includes(event.status)) return fail(res, 409, "EVENT_TERMINAL", "A terminal event run sheet cannot be changed");
  const parsed = runSheetInput.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Run sheet details are invalid");
  for (const item of parsed.data.timeline) if (item.ownerId && !await activeMember(item.ownerId, req.session!.organizationId)) return fail(res, 400, "INVALID_TIMELINE_OWNER", "Timeline owner must be an active member of this organization");
  const data = await RunSheet.findOneAndUpdate(
    { organizationId: req.session!.organizationId, eventId: event._id },
    { $set: { ...parsed.data, updatedBy: req.session!.userId } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  await audit(req, "event.run_sheet_saved", data._id);
  res.json({ data });
});

router.get("/events/:eventId/crew", async (req: Authed, res) => {
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  const crew = await Crew.find({ organizationId: req.session!.organizationId, eventId: event._id }).sort({ shiftStartsAt: 1 }).populate("userId", "name email role");
  res.json({ data: crew });
});
router.post("/events/:eventId/crew", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Event manager permissions are required");
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  if (!["confirmed", "in_progress"].includes(event.status)) return fail(res, 409, "EVENT_NOT_READY", "Crew can only be scheduled for confirmed or live events");
  const parsed = z.object({ userId: z.string().regex(/^[a-f\\d]{24}$/i), duty: z.string().trim().min(2).max(120), shiftStartsAt: z.coerce.date(), shiftEndsAt: z.coerce.date(), notes: z.string().trim().max(1000).default("") }).safeParse(req.body);
  if (!parsed.success || parsed.data.shiftEndsAt <= parsed.data.shiftStartsAt) return fail(res, 400, "VALIDATION_ERROR", "Crew member and a valid shift window are required");
  if (parsed.data.shiftStartsAt < event.startsAt || parsed.data.shiftEndsAt > event.endsAt) return fail(res, 400, "SHIFT_OUTSIDE_EVENT", "Crew shift must fit within the event schedule");
  const member = await activeMember(parsed.data.userId, req.session!.organizationId);
  if (!member) return fail(res, 400, "INVALID_CREW_MEMBER", "Crew member must belong to this organization");
  const conflict = await Crew.findOne({
    organizationId: req.session!.organizationId,
    userId: parsed.data.userId,
    status: { $ne: "cancelled" },
    shiftStartsAt: { $lt: parsed.data.shiftEndsAt },
    shiftEndsAt: { $gt: parsed.data.shiftStartsAt }
  }).select("_id eventId");
  if (conflict) return fail(res, 409, "CREW_SHIFT_CONFLICT", "This member already has an overlapping active shift");
  const assignment = await Crew.create({ ...parsed.data, organizationId: req.session!.organizationId, eventId: event._id, assignedBy: req.session!.userId });
  await audit(req, "event.crew_assigned", assignment._id, { userId: parsed.data.userId, duty: parsed.data.duty });
  res.status(201).json({ data: assignment });
});
router.patch("/crew-assignments/:id/status", async (req: Authed, res) => {
  if (!Types.ObjectId.isValid(String(req.params.id))) return fail(res, 400, "INVALID_ID", "Crew assignment id is invalid");
  const parsed = z.object({ status: z.enum(["confirmed", "checked_in", "checked_out", "cancelled"]) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Crew status is invalid");
  const assignment = await Crew.findOne({ _id: req.params.id, organizationId: req.session!.organizationId });
  if (!assignment) return fail(res, 404, "CREW_ASSIGNMENT_NOT_FOUND", "Crew assignment not found");
  const self = String(assignment.userId) === req.session!.userId;
  if (!manager(req) && !self) return fail(res, 403, "FORBIDDEN", "Only event managers or the assigned crew member can update this shift");
  if (!canTransitionCrew(assignment.status, parsed.data.status)) return fail(res, 409, "INVALID_CREW_TRANSITION", "Crew shift transition is not allowed");
  if (self && !manager(req) && !((assignment.status === "confirmed" && parsed.data.status === "checked_in") || (assignment.status === "checked_in" && parsed.data.status === "checked_out"))) return fail(res, 403, "FORBIDDEN", "Crew members may only check in or out of their own confirmed shift");
  assignment.status = parsed.data.status;
  await assignment.save();
  await audit(req, "event.crew_status_changed", assignment._id, { status: assignment.status });
  res.json({ data: assignment });
});

router.get("/events/:eventId/tasks", async (req: Authed, res) => {
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  const tasks = await Task.find({ organizationId: req.session!.organizationId, eventId: event._id }).sort({ dueAt: 1 }).populate("assignedTo", "name email role");
  res.json({ data: tasks });
});
router.post("/events/:eventId/tasks", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Event manager permissions are required");
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  if (!["confirmed", "in_progress"].includes(event.status)) return fail(res, 409, "EVENT_NOT_READY", "Tasks can only be created for confirmed or live events");
  const parsed = z.object({ title: z.string().trim().min(3).max(180), description: z.string().trim().max(2000).default(""), priority: z.enum(["low", "normal", "high", "critical"]).default("normal"), dueAt: z.coerce.date(), assignedTo: z.string().regex(/^[a-f\\d]{24}$/i).optional() }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Event task details are invalid");
  if (parsed.data.assignedTo && !await activeMember(parsed.data.assignedTo, req.session!.organizationId)) return fail(res, 400, "INVALID_TASK_OWNER", "Task owner must be an active member of this organization");
  const task = await Task.create({ ...parsed.data, organizationId: req.session!.organizationId, eventId: event._id, createdBy: req.session!.userId });
  await audit(req, "event.task_created", task._id, { title: task.title, priority: task.priority });
  res.status(201).json({ data: task });
});
router.patch("/event-tasks/:id/status", async (req: Authed, res) => {
  if (!Types.ObjectId.isValid(String(req.params.id))) return fail(res, 400, "INVALID_ID", "Task id is invalid");
  const parsed = z.object({ status: z.enum(["planned", "in_progress", "blocked", "done", "cancelled"]), completionNotes: z.string().trim().min(5).max(2000).optional() }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Task status update is invalid");
  const task = await Task.findOne({ _id: req.params.id, organizationId: req.session!.organizationId });
  if (!task) return fail(res, 404, "TASK_NOT_FOUND", "Event task not found");
  const self = task.assignedTo && String(task.assignedTo) === req.session!.userId;
  if (!manager(req) && !self) return fail(res, 403, "FORBIDDEN", "Only event managers or the assigned member can update this task");
  if (!canTransitionTask(task.status, parsed.data.status)) return fail(res, 409, "INVALID_TASK_TRANSITION", "Task lifecycle transition is not allowed");
  if (parsed.data.status === "done" && !parsed.data.completionNotes) return fail(res, 400, "COMPLETION_NOTES_REQUIRED", "Add completion notes before marking the task done");
  if (self && !manager(req) && parsed.data.status === "cancelled") return fail(res, 403, "FORBIDDEN", "Assigned crew members cannot cancel tasks");
  task.status = parsed.data.status;
  if (parsed.data.status === "done") { task.completionNotes = parsed.data.completionNotes; task.completedAt = new Date(); }
  await task.save();
  await audit(req, "event.task_status_changed", task._id, { status: task.status });
  res.json({ data: task });
});

router.get("/events/:eventId/incidents", async (req: Authed, res) => {
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  const incidents = await Incident.find({ organizationId: req.session!.organizationId, eventId: event._id }).sort({ createdAt: -1 }).populate("reportedBy assignedTo", "name email");
  res.json({ data: incidents });
});
router.post("/events/:eventId/incidents", async (req: Authed, res) => {
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  if (["completed", "cancelled"].includes(event.status)) return fail(res, 409, "EVENT_TERMINAL", "Incidents cannot be reported against a terminal event");
  const parsed = z.object({ title: z.string().trim().min(3).max(180), description: z.string().trim().min(8).max(3000), severity: z.enum(["low", "medium", "high", "critical"]) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Incident details are invalid");
  const incident = await Incident.create({ ...parsed.data, organizationId: req.session!.organizationId, eventId: event._id, reportedBy: req.session!.userId });
  await audit(req, "event.incident_reported", incident._id, { severity: incident.severity });
  res.status(201).json({ data: incident });
});
router.patch("/event-incidents/:id/assign", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Event manager permissions are required");
  if (!Types.ObjectId.isValid(String(req.params.id))) return fail(res, 400, "INVALID_ID", "Incident id is invalid");
  const parsed = z.object({ assignedTo: z.string().regex(/^[a-f\\d]{24}$/i) }).safeParse(req.body);
  if (!parsed.success || !await activeMember(parsed.data.assignedTo, req.session!.organizationId)) return fail(res, 400, "INVALID_ASSIGNEE", "Incident assignee must be an active organization member");
  const incident = await Incident.findOne({ _id: req.params.id, organizationId: req.session!.organizationId });
  if (!incident) return fail(res, 404, "INCIDENT_NOT_FOUND", "Event incident not found");
  if (incident.status === "closed") return fail(res, 409, "INCIDENT_CLOSED", "Closed incidents cannot be reassigned");
  incident.assignedTo = parsed.data.assignedTo;
  await incident.save();
  await audit(req, "event.incident_assigned", incident._id, { assignedTo: parsed.data.assignedTo });
  res.json({ data: incident });
});
router.patch("/event-incidents/:id/status", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Event manager permissions are required");
  if (!Types.ObjectId.isValid(String(req.params.id))) return fail(res, 400, "INVALID_ID", "Incident id is invalid");
  const parsed = z.object({ status: z.enum(["triaged", "resolved", "closed"]), resolutionNotes: z.string().trim().min(5).max(2000).optional() }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Incident status update is invalid");
  const incident = await Incident.findOne({ _id: req.params.id, organizationId: req.session!.organizationId });
  if (!incident) return fail(res, 404, "INCIDENT_NOT_FOUND", "Event incident not found");
  if (!canTransitionIncident(incident.status, parsed.data.status)) return fail(res, 409, "INVALID_INCIDENT_TRANSITION", "Incident lifecycle transition is not allowed");
  if (parsed.data.status === "resolved" && !parsed.data.resolutionNotes) return fail(res, 400, "RESOLUTION_NOTES_REQUIRED", "Resolution notes are required");
  incident.status = parsed.data.status;
  if (parsed.data.status === "resolved") { incident.resolutionNotes = parsed.data.resolutionNotes; incident.resolvedAt = new Date(); }
  await incident.save();
  await audit(req, "event.incident_status_changed", incident._id, { status: incident.status });
  res.json({ data: incident });
});

router.get("/events/:eventId/closeout", async (req: Authed, res) => {
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  const closeout = await Closeout.findOne({ organizationId: req.session!.organizationId, eventId: event._id });
  if (!closeout) return fail(res, 404, "CLOSEOUT_NOT_FOUND", "Event close-out has not been submitted");
  res.json({ data: closeout });
});
router.post("/events/:eventId/closeout", async (req: Authed, res) => {
  if (!manager(req)) return fail(res, 403, "FORBIDDEN", "Event manager permissions are required");
  const event = await getEvent(req, String(req.params.eventId));
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  const parsed = z.object({
    summary: z.string().trim().min(10).max(4000),
    checklist: z.array(z.object({ key: z.string().trim().min(1).max(60), label: z.string().trim().min(2).max(180), complete: z.boolean(), notes: z.string().trim().max(500).default("") })).min(1).max(30)
  }).safeParse(req.body);
  if (!parsed.success || new Set(parsed.data.checklist.map((item) => item.key)).size !== parsed.data.checklist.length) return fail(res, 400, "VALIDATION_ERROR", "Close-out summary and unique checklist items are required");
  const IncidentCase = mongoose.models.VenueIncidentCase;
  const [tasks, crew, incidents, existing, blockingCases] = await Promise.all([
    Task.find({ organizationId: req.session!.organizationId, eventId: event._id }).select("status"),
    Crew.find({ organizationId: req.session!.organizationId, eventId: event._id }).select("status"),
    Incident.find({ organizationId: req.session!.organizationId, eventId: event._id }).select("status"),
    Closeout.findOne({ organizationId: req.session!.organizationId, eventId: event._id }).select("_id"),
    IncidentCase ? IncidentCase.countDocuments({ organizationId: req.session!.organizationId, eventId: event._id, severity: "critical", status: { $ne: "resolved" } }) : Promise.resolve(0)
  ]);
  if (existing) return fail(res, 409, "CLOSEOUT_EXISTS", "An event close-out has already been submitted");
  if (blockingCases > 0) return fail(res, 409, "CRITICAL_INCIDENTS_UNRESOLVED", "Critical incident cases must receive independent resolution approval before event close-out");
  const allowed = canCloseEvent({ eventStatus: event.status, tasks: tasks.map((x) => x.status), crew: crew.map((x) => x.status), incidents: incidents.map((x) => x.status), checklistComplete: parsed.data.checklist.every((item) => item.complete) });
  if (!allowed) return fail(res, 409, "CLOSEOUT_BLOCKED", "Complete the event, delivery tasks, crew shifts, incident resolution, and close-out checklist before submission");
  const closeout = await Closeout.create({ ...parsed.data, organizationId: req.session!.organizationId, eventId: event._id, submittedBy: req.session!.userId });
  await audit(req, "event.closeout_submitted", closeout._id, { checklistItems: parsed.data.checklist.length });
  res.status(201).json({ data: closeout });
});

export const eventDeliveryRouter = router;
