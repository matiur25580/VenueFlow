import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { Router } from "express";
import mongoose, { Schema, Types } from "mongoose";
import { z } from "zod";
import { canTransitionVendor, canTransitionVendorAssignment, evaluateVendorCompliance } from "../services/vendorCompliance.js";
import { summarizeVendorFulfillment, type VendorFulfillmentStatus } from "../services/vendorFulfillmentIntelligence.js";

const Event = mongoose.models.VenueEvent ?? mongoose.model("VenueEvent", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true }
}));
const Audit = mongoose.models.VenueAudit ?? mongoose.model("VenueAudit", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  actorId: { type: Schema.Types.ObjectId, required: true },
  action: { type: String, required: true },
  resourceId: { type: Schema.Types.ObjectId, required: true },
  at: { type: Date, default: Date.now },
  details: { type: Schema.Types.Mixed }
}, { versionKey: false }));

const documentSchema = new Schema({
  type: { type: String, enum: ["insurance", "business_license", "safety_certificate", "food_safety", "other"], required: true },
  reference: { type: String, required: true, trim: true, maxlength: 500 },
  issuedAt: { type: Date },
  expiresAt: { type: Date },
  verificationStatus: { type: String, enum: ["pending", "verified", "rejected"], default: "pending" },
  verifiedAt: { type: Date },
  verifiedBy: { type: Schema.Types.ObjectId, ref: "VenueUser" },
  notes: { type: String, trim: true, maxlength: 500 }
});

const Vendor = mongoose.models.VenueVendor ?? mongoose.model("VenueVendor", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  vendorCode: { type: String, required: true, uppercase: true, trim: true },
  legalName: { type: String, required: true, trim: true, maxlength: 160 },
  contactName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  phone: { type: String, required: true, trim: true, maxlength: 40 },
  serviceCategories: { type: [String], enum: ["catering", "security", "audio_visual", "staging", "cleaning", "transport", "medical", "production", "other"], required: true },
  riskTier: { type: String, enum: ["low", "medium", "high"], default: "medium" },
  status: { type: String, enum: ["onboarding", "approved", "suspended", "rejected"], default: "onboarding" },
  complianceDocuments: { type: [documentSchema], default: [] },
  createdBy: { type: Schema.Types.ObjectId, required: true },
  updatedBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true }).index({ organizationId: 1, vendorCode: 1 }, { unique: true }));

const Assignment = mongoose.models.VenueVendorAssignment ?? mongoose.model("VenueVendorAssignment", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, ref: "VenueEvent", required: true },
  vendorId: { type: Schema.Types.ObjectId, ref: "VenueVendor", required: true },
  serviceScope: { type: String, required: true, trim: true, maxlength: 1000 },
  status: { type: String, enum: ["invited", "confirmed", "declined", "completed", "cancelled"], default: "invited" },
  agreedAmount: { type: Number, min: 0 },
  currency: { type: String, uppercase: true, trim: true, minlength: 3, maxlength: 3, default: "USD" },
  createdBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true }).index({ organizationId: 1, eventId: 1, vendorId: 1 }, { unique: true }));

type Session = { userId: string; organizationId: string; role: string };
type Authed = Request & { session?: Session };

function auth(req: Authed, res: Response, next: NextFunction) {
  const value = req.header("authorization")?.replace(/^Bearer /, "");
  if (!value) { res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in is required" } }); return; }
  const [body, signature] = value.split(".");
  if (!body || !signature) { res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Invalid access token" } }); return; }
  const secret = process.env.JWT_SECRET || "venueflow-development-secret-change-me";
  const expected = createHmac("sha256", secret).update(body).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Invalid access token" } }); return;
  }
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as Session & { exp: number };
    if (data.exp < Date.now()) throw new Error("expired");
    req.session = { userId: data.userId, organizationId: data.organizationId, role: data.role };
    next();
  } catch {
    res.status(401).json({ error: { code: "EXPIRED_TOKEN", message: "Access token expired" } });
  }
}

function permit(...roles: string[]) {
  return (req: Authed, res: Response, next: NextFunction) => {
    if (!req.session || !roles.includes(req.session.role)) {
      res.status(403).json({ error: { code: "FORBIDDEN", message: "Insufficient role permissions" } }); return;
    }
    next();
  };
}
function fail(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ error: { code, message } });
}
const router = Router();
router.use(auth);

const vendorInput = z.object({
  vendorCode: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),
  legalName: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(2).max(100),
  email: z.string().email().max(254),
  phone: z.string().trim().min(5).max(40),
  serviceCategories: z.array(z.enum(["catering", "security", "audio_visual", "staging", "cleaning", "transport", "medical", "production", "other"])).min(1).max(9),
  riskTier: z.enum(["low", "medium", "high"]).default("medium")
});
const documentInput = z.object({
  type: z.enum(["insurance", "business_license", "safety_certificate", "food_safety", "other"]),
  reference: z.string().trim().min(1).max(500),
  issuedAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
  notes: z.string().trim().max(500).optional()
});

function complianceState(vendor: { serviceCategories: string[]; complianceDocuments: Array<{ type: string; expiresAt?: Date; verificationStatus: string }> }, now = new Date()) {
  return evaluateVendorCompliance(vendor.serviceCategories, vendor.complianceDocuments, now);
}

router.get("/vendors", async (req: Authed, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 25));
  const filter: Record<string, unknown> = { organizationId: req.session!.organizationId };
  if (typeof req.query.status === "string") filter.status = req.query.status;
  if (typeof req.query.category === "string") filter.serviceCategories = req.query.category;
  const [vendors, total] = await Promise.all([
    Vendor.find(filter).sort({ legalName: 1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    Vendor.countDocuments(filter)
  ]);
  res.json({ data: vendors.map((vendor) => ({ ...vendor, compliance: complianceState(vendor as unknown as { serviceCategories: string[]; complianceDocuments: Array<{ type: string; expiresAt?: Date; verificationStatus: string }> }) })), pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
});

router.post("/vendors", permit("owner", "admin", "venue_manager", "event_manager"), async (req: Authed, res) => {
  const parsed = vendorInput.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Vendor profile is invalid");
  const vendor = await Vendor.create({
    ...parsed.data,
    vendorCode: parsed.data.vendorCode.toUpperCase(),
    organizationId: req.session!.organizationId,
    createdBy: req.session!.userId,
    updatedBy: req.session!.userId
  });
  await Audit.create({ organizationId: req.session!.organizationId, actorId: req.session!.userId, action: "vendor.created", resourceId: vendor._id, details: { vendorCode: vendor.vendorCode } });
  res.status(201).json({ data: { ...vendor.toObject(), compliance: complianceState(vendor) } });
});

router.post("/vendors/:id/compliance-documents", permit("owner", "admin", "venue_manager"), async (req: Authed, res) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) return fail(res, 400, "INVALID_ID", "Vendor id is invalid");
  const parsed = z.object({ documents: z.array(documentInput).min(1).max(20) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Compliance document references are invalid");
  if (parsed.data.documents.some((doc) => doc.issuedAt && doc.expiresAt && doc.expiresAt < doc.issuedAt)) {
    return fail(res, 400, "INVALID_DOCUMENT_DATES", "A document expiry date cannot precede its issue date");
  }
  const vendor = await Vendor.findOne({ _id: id, organizationId: req.session!.organizationId });
  if (!vendor) return fail(res, 404, "VENDOR_NOT_FOUND", "Vendor not found");
  if (vendor.status === "approved") return fail(res, 409, "VENDOR_ALREADY_APPROVED", "Suspend or move the vendor back to onboarding before replacing compliance documents");
  vendor.complianceDocuments.push(...parsed.data.documents.map((doc) => ({ ...doc, verificationStatus: "pending" })));
  vendor.updatedBy = new Types.ObjectId(req.session!.userId);
  await vendor.save();
  await Audit.create({ organizationId: req.session!.organizationId, actorId: req.session!.userId, action: "vendor.compliance_documents_added", resourceId: vendor._id, details: { count: parsed.data.documents.length } });
  res.json({ data: { ...vendor.toObject(), compliance: complianceState(vendor) } });
});

router.patch("/vendors/:id/compliance-documents/:documentId", permit("owner", "admin", "venue_manager"), async (req: Authed, res) => {
  const id = String(req.params.id), documentId = String(req.params.documentId);
  if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(documentId)) return fail(res, 400, "INVALID_ID", "Vendor or document id is invalid");
  const parsed = z.object({ verificationStatus: z.enum(["verified", "rejected"]), notes: z.string().trim().max(500).optional() }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Document verification update is invalid");
  const vendor = await Vendor.findOne({ _id: id, organizationId: req.session!.organizationId });
  if (!vendor) return fail(res, 404, "VENDOR_NOT_FOUND", "Vendor not found");
  const document = vendor.complianceDocuments.id(documentId);
  if (!document) return fail(res, 404, "DOCUMENT_NOT_FOUND", "Compliance document not found");
  if (document.expiresAt && document.expiresAt < new Date() && parsed.data.verificationStatus === "verified") {
    return fail(res, 409, "DOCUMENT_EXPIRED", "Expired compliance documents cannot be verified");
  }
  document.verificationStatus = parsed.data.verificationStatus;
  document.notes = parsed.data.notes;
  document.verifiedAt = parsed.data.verificationStatus === "verified" ? new Date() : undefined;
  document.verifiedBy = parsed.data.verificationStatus === "verified" ? new Types.ObjectId(req.session!.userId) : undefined;
  vendor.updatedBy = new Types.ObjectId(req.session!.userId);
  await vendor.save();
  await Audit.create({ organizationId: req.session!.organizationId, actorId: req.session!.userId, action: `vendor.compliance_document_${document.verificationStatus}`, resourceId: vendor._id, details: { documentId, verificationStatus: document.verificationStatus } });
  res.json({ data: { ...vendor.toObject(), compliance: complianceState(vendor) } });
});

router.patch("/vendors/:id/status", permit("owner", "admin", "venue_manager"), async (req: Authed, res) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) return fail(res, 400, "INVALID_ID", "Vendor id is invalid");
  const parsed = z.object({ status: z.enum(["approved", "suspended", "rejected", "onboarding"]) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Vendor status is invalid");
  const vendor = await Vendor.findOne({ _id: id, organizationId: req.session!.organizationId });
  if (!vendor) return fail(res, 404, "VENDOR_NOT_FOUND", "Vendor not found");
  if (!canTransitionVendor(vendor.status, parsed.data.status)) return fail(res, 409, "INVALID_VENDOR_TRANSITION", "Vendor status transition is not allowed");
  if (parsed.data.status === "approved") {
    const compliance = complianceState(vendor);
    if (!compliance.complete) return res.status(409).json({ error: { code: "COMPLIANCE_INCOMPLETE", message: "Vendor is missing verified, unexpired mandatory compliance documents", missing: compliance.missing } });
  }
  vendor.status = parsed.data.status;
  vendor.updatedBy = new Types.ObjectId(req.session!.userId);
  await vendor.save();
  await Audit.create({ organizationId: req.session!.organizationId, actorId: req.session!.userId, action: "vendor.status_changed", resourceId: vendor._id, details: { status: vendor.status } });
  res.json({ data: { ...vendor.toObject(), compliance: complianceState(vendor) } });
});

router.get("/events/:eventId/vendors", async (req: Authed, res) => {
  const eventId = String(req.params.eventId);
  if (!Types.ObjectId.isValid(eventId)) return fail(res, 400, "INVALID_ID", "Event id is invalid");
  const event = await Event.findOne({ _id: eventId, organizationId: req.session!.organizationId }).select("_id");
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  const assignments = await Assignment.find({ eventId, organizationId: req.session!.organizationId }).sort({ createdAt: -1 }).populate("vendorId", "vendorCode legalName serviceCategories status");
  res.json({ data: assignments });
});

router.post("/events/:eventId/vendors", permit("owner", "admin", "venue_manager", "event_manager"), async (req: Authed, res) => {
  const eventId = String(req.params.eventId);
  if (!Types.ObjectId.isValid(eventId)) return fail(res, 400, "INVALID_ID", "Event id is invalid");
  const parsed = z.object({
    vendorId: z.string().refine(Types.ObjectId.isValid),
    serviceScope: z.string().trim().min(4).max(1000),
    agreedAmount: z.number().min(0).optional(),
    currency: z.string().trim().length(3).default("USD")
  }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Vendor assignment details are invalid");
  const [event, vendor] = await Promise.all([
    Event.findOne({ _id: eventId, organizationId: req.session!.organizationId }).select("_id status"),
    Vendor.findOne({ _id: parsed.data.vendorId, organizationId: req.session!.organizationId }).select("_id status")
  ]);
  if (!event) return fail(res, 404, "EVENT_NOT_FOUND", "Event not found");
  if (["completed", "cancelled"].includes(event.status)) return fail(res, 409, "EVENT_TERMINAL", "Vendors cannot be assigned to completed or cancelled events");
  if (!vendor) return fail(res, 404, "VENDOR_NOT_FOUND", "Vendor not found");
  if (vendor.status !== "approved") return fail(res, 409, "VENDOR_NOT_APPROVED", "Only approved vendors can be assigned to an event");
  const assignment = await Assignment.create({
    organizationId: req.session!.organizationId,
    eventId: event._id,
    vendorId: vendor._id,
    serviceScope: parsed.data.serviceScope,
    agreedAmount: parsed.data.agreedAmount,
    currency: parsed.data.currency.toUpperCase(),
    createdBy: req.session!.userId
  });
  await Audit.create({ organizationId: req.session!.organizationId, actorId: req.session!.userId, action: "event.vendor_assigned", resourceId: assignment._id, details: { eventId, vendorId: vendor._id.toString() } });
  res.status(201).json({ data: assignment });
});

router.patch("/event-vendor-assignments/:id/status", permit("owner", "admin", "venue_manager", "event_manager"), async (req: Authed, res) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) return fail(res, 400, "INVALID_ID", "Assignment id is invalid");
  const parsed = z.object({ status: z.enum(["confirmed", "declined", "completed", "cancelled"]) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Assignment status is invalid");
  const assignment = await Assignment.findOne({ _id: id, organizationId: req.session!.organizationId });
  if (!assignment) return fail(res, 404, "ASSIGNMENT_NOT_FOUND", "Vendor assignment not found");
  if (!canTransitionVendorAssignment(assignment.status, parsed.data.status)) return fail(res, 409, "INVALID_ASSIGNMENT_TRANSITION", "Vendor assignment status transition is not allowed");
  assignment.status = parsed.data.status;
  await assignment.save();
  await Audit.create({ organizationId: req.session!.organizationId, actorId: req.session!.userId, action: "event.vendor_assignment_status_changed", resourceId: assignment._id, details: { status: assignment.status } });
  res.json({ data: assignment });
});


const reportingDate = z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Date must be a valid YYYY-MM-DD calendar date");

router.get("/vendors/fulfillment-summary", async (req: Authed, res) => {
  const query = z.object({ from: reportingDate.optional(), to: reportingDate.optional() }).safeParse(req.query);
  if (!query.success) return fail(res, 400, "INVALID_REPORTING_PERIOD", "Use valid YYYY-MM-DD from and to dates");
  const today = new Date();
  const defaultTo = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const defaultFrom = new Date(defaultTo);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 89);
  const from = query.data.from ? new Date(`${query.data.from}T00:00:00.000Z`) : defaultFrom;
  const toStart = query.data.to ? new Date(`${query.data.to}T00:00:00.000Z`) : defaultTo;
  const toExclusive = new Date(toStart);
  toExclusive.setUTCDate(toExclusive.getUTCDate() + 1);
  const days = (toExclusive.getTime() - from.getTime()) / 86400000;
  if (from.getTime() >= toExclusive.getTime() || days > 366) {
    return fail(res, 400, "INVALID_REPORTING_PERIOD", "The reporting period must be ordered and no longer than 366 days");
  }
  const assignments = await Assignment.find({
    organizationId: req.session!.organizationId,
    createdAt: { $gte: from, $lt: toExclusive }
  }).sort({ createdAt: -1 }).limit(5001).populate("vendorId", "vendorCode legalName").lean();
  if (assignments.length > 5000) {
    return fail(res, 422, "REPORTING_WINDOW_TOO_LARGE", "More than 5,000 assignments match; narrow the reporting period");
  }
  const rows = assignments.flatMap((assignment) => {
    const vendor = assignment.vendorId as unknown as { _id?: Types.ObjectId; vendorCode?: string; legalName?: string } | null;
    if (!vendor?._id || !vendor.vendorCode || !vendor.legalName) return [];
    return [{
      vendorId: vendor._id.toString(),
      vendorCode: vendor.vendorCode,
      legalName: vendor.legalName,
      status: assignment.status as VendorFulfillmentStatus
    }];
  });
  res.json({
    data: summarizeVendorFulfillment(rows),
    period: { from: from.toISOString().slice(0, 10), to: new Date(toExclusive.getTime() - 86400000).toISOString().slice(0, 10) },
    assignmentCount: assignments.length
  });
});

export const vendorOperationsRouter = router;
