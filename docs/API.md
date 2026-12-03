# VenueFlow API — M3

Base path: `/api/v1`. Protected endpoints require `Authorization: Bearer <token>`. Tenant scope comes from the signed session; clients must not submit organization IDs as authority.

## Identity and operations

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Create organization owner |
| POST | `/auth/login` | Sign in |
| GET | `/auth/me` | Current account and organization |
| GET/POST | `/venues` | List/register tenant venues |
| GET/POST | `/events` | List/schedule tenant events |
| PATCH | `/events/:id/status` | Guarded event lifecycle |
| GET | `/dashboard` | Venue/event/incident summary |
| GET | `/audit` | Owner/admin audit history |

Event scheduling validates active venue and venue-space ownership, attendance against space capacity, valid time ranges, and overlaps with confirmed/in-progress events. Event transitions are draft → confirmed → in_progress → completed, with cancellation allowed from nonterminal states.

## Vendor qualification and compliance

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/vendors?page=1&pageSize=25` | Tenant-scoped vendor register; optional `status` and `category` filters | Any member |
| POST | `/vendors` | Register vendor for onboarding | Owner/admin/venue_manager/event_manager |
| POST | `/vendors/:id/compliance-documents` | Add evidence reference metadata | Owner/admin/venue_manager |
| PATCH | `/vendors/:id/compliance-documents/:documentId` | Verify/reject a compliance reference | Owner/admin/venue_manager |
| PATCH | `/vendors/:id/status` | Approve, suspend, reject, or re-onboard vendor | Owner/admin/venue_manager |

Vendor registration captures vendor code, legal name, contact, email, phone, service categories, and risk tier. Vendor codes are unique within the organization. Initial status is `onboarding`.

Compliance evidence is reference metadata only: document type, secure storage reference, issue/expiry dates, verification status, verifier, timestamp, and notes. No file upload, file parsing, or file serving is implemented. A reference is not considered valid until an authorized reviewer marks it verified and it is not expired.

Approval requires verified, unexpired insurance and business-license references. Catering vendors additionally require verified, unexpired food-safety evidence. API responses expose `compliance.complete`, `required`, and `missing` to explain approval blockers.

Vendor lifecycle: onboarding → approved/suspended/rejected; approved → suspended; suspended → onboarding/rejected; rejected is terminal. A suspended vendor can re-enter onboarding and refresh compliance records.

## Event vendor assignments

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/events/:eventId/vendors` | List assignments for an in-tenant event | Any member |
| POST | `/events/:eventId/vendors` | Assign an approved in-tenant vendor to an active event | Owner/admin/venue_manager/event_manager |
| PATCH | `/event-vendor-assignments/:id/status` | Update assignment lifecycle | Owner/admin/venue_manager/event_manager |

Assignment creation requires vendor ID and service scope; agreed amount and ISO currency code are optional. Only approved vendors can be assigned. Completed/cancelled events reject new assignments. The unique organization/event/vendor index prevents duplicate assignments.

Assignment lifecycle: invited → confirmed/declined/cancelled; confirmed → completed/cancelled. Declined, completed, and cancelled are terminal. Assignment and vendor qualification changes emit tenant-scoped audit events.

## Error behavior

Validation errors return 400, missing/invalid sessions return 401, insufficient roles return 403, unknown tenant-scoped resources return 404, and duplicate vendor codes/assignments or invalid lifecycle/compliance transitions return 409. A cross-organization resource is treated as not found or an invalid reference rather than revealing another tenant's data.


## Event delivery and crew operations

All endpoints below are tenant-scoped and require a valid bearer token. Event IDs and member IDs are resolved within the authenticated organization.

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/members` | List organization members for assignment pickers | Any member |
| GET | `/events/:eventId/run-sheet` | Retrieve event brief, venue notes, emergency contact, and timeline | Any member |
| PUT | `/events/:eventId/run-sheet` | Create/update run sheet and timeline | Owner/admin/venue_manager/event_manager |
| GET | `/events/:eventId/crew` | List scheduled crew shifts | Any member |
| POST | `/events/:eventId/crew` | Assign a member to a duty and shift window | Owner/admin/venue_manager/event_manager |
| PATCH | `/crew-assignments/:id/status` | Confirm, check in/out, or cancel a shift | Event manager or assigned member (self check-in/out only) |
| GET | `/events/:eventId/tasks` | List delivery tasks | Any member |
| POST | `/events/:eventId/tasks` | Create a prioritized, assigned task | Owner/admin/venue_manager/event_manager |
| PATCH | `/event-tasks/:id/status` | Progress, block, complete, or cancel a task | Event manager or assigned member |
| GET | `/events/:eventId/incidents` | List event incidents | Any member |
| POST | `/events/:eventId/incidents` | Report an event incident | Any member |
| PATCH | `/event-incidents/:id/assign` | Assign incident to an organization member | Owner/admin/venue_manager/event_manager |
| PATCH | `/event-incidents/:id/status` | Triage, resolve, or close an incident | Owner/admin/venue_manager/event_manager |
| GET | `/events/:eventId/closeout` | Retrieve submitted post-event close-out | Any member |
| POST | `/events/:eventId/closeout` | Submit post-event assurance checklist and summary | Owner/admin/venue_manager/event_manager |

### Run sheets
Run sheets are unique per tenant/event and store the event brief, venue/access notes, emergency contact, and an ordered timeline. Each timeline entry may be assigned to an organization member. Terminal events cannot have their run sheets changed.

### Crew and shifts
Crew can only be scheduled for confirmed or live events. Every shift has a duty and start/end time; the end must follow the start and the shift must fit inside the event schedule. Overlapping active shifts for the same organization member are rejected, as are duplicate event/member assignments. The assigned member can confirm then check in and check out; event managers can administer permitted lifecycle transitions. Cross-tenant member IDs are rejected.

### Delivery tasks
Tasks carry a title, description, priority, due time, optional organization member, and status. Lifecycle: planned → in_progress → blocked/done; blocked → in_progress/cancelled; in_progress may return to planned. Completion requires notes. Only event managers or the assigned member may progress a task; assigned members cannot cancel tasks.

### Event incidents
Any organization member can report an incident with severity and description. Event managers can assign an active organization member and progress incidents through open → triaged → resolved → closed. Resolution requires notes; terminal events reject new incidents.

### Post-event close-out
Close-out is one-time and requires the event to be completed, every delivery task done/cancelled, every crew shift checked out/cancelled, every incident closed, and every submitted checklist item complete. The close-out record stores a summary, checklist, submitter, and timestamp. The API does not claim automatic event completion, staffing notifications, or external emergency-service integration.

## M5 — Event financial controls

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/events/:eventId/finance` | Event budget, expense register and spend summary | Any member |
| PUT | `/events/:eventId/budget` | Create/update event budget envelope | Owner/admin/venue_manager/event_manager |
| POST | `/events/:eventId/expenses` | Record a proposed expense | Owner/admin/venue_manager/event_manager |
| PATCH | `/event-expenses/:id/status` | Approve, reject or mark an approved expense paid | Owner/admin/venue_manager |

Budgets use one ISO currency per event. Expenses must match that currency and require a configured budget. Approved and paid expenses count as committed spend; approval is rejected if it would exceed the event budget. Paid and rejected expenses are terminal. Optional vendor-assignment references must belong to the same event and tenant. These records do not initiate bank transfers, invoices, card charges or payment-provider operations.

## M6 — Attendee registration and access

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/events/:eventId/attendees?page=1&pageSize=50&status=registered` | Paged attendee register; email is excluded from list responses | Any member |
| POST | `/events/:eventId/attendees` | Register attendee and issue a unique operational registration code | Owner/admin/venue_manager/event_manager/staff |
| PATCH | `/event-attendees/:id/check-in` | Check in a registered attendee | Owner/admin/venue_manager/event_manager/staff |
| PATCH | `/event-attendees/:id/cancel` | Cancel a registration before check-in | Owner/admin/venue_manager/event_manager |
| GET | `/events/:eventId/access-summary` | Registered, checked-in, cancelled and expected attendance counts | Any member |

Registration enforces both the event expected-attendance limit and the associated venue capacity. A unique tenant/event/email index prevents duplicate registrations. Check-in is single-use and audited; terminal events reject registrations and check-ins. Registration codes are operational references, not cryptographic tickets or identity credentials. No public ticket sales, payment processing, QR scanning, identity verification or turnstile integration is included.


## M7 — Venue asset lifecycle and maintenance

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/venues/:venueId/assets?page=1&pageSize=50&status=active&category=audio_visual` | Paged venue asset register with optional filters | Any member |
| POST | `/venues/:venueId/assets` | Register an asset with unique venue-scoped code | Owner/admin/venue_manager |
| PATCH | `/venue-assets/:id/status` | Transition active/maintenance/retired lifecycle | Owner/admin/venue_manager |
| GET | `/venue-assets/:id/work-orders` | List asset maintenance work orders | Any member |
| POST | `/venue-assets/:id/work-orders` | Create a prioritized maintenance work order | Owner/admin/venue_manager |
| PATCH | `/venue-asset-work-orders/:id/status` | Start, complete or cancel a work order | Owner/admin/venue_manager |

Asset lifecycle: active → maintenance/retired; maintenance → active/retired; retired is terminal. Creating a work order moves an active asset into maintenance. Reactivation is rejected while open/in-progress work orders exist. Completion requires resolution notes. All records and references are organization-scoped; asset codes are unique within a venue. Work-order history is retained as operational records and emits audit events.

## M8 — Event performance intelligence

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/events/:eventId/performance` | Derived operational scorecard for an in-tenant event | Any member |

The deterministic score weights task completion 35%, crew close-out 20%, incident closure 25%, and attendee check-in against expected attendance 20%. Attendance is capped at 100% for the score while the raw rate is also returned. Budget utilization is calculated from approved/paid expense commitments and is reported as null when no budget exists; it does not alter the score. This is an operational indicator, not an audited financial statement, safety certification, or predictive model.


## M9 — Event readiness governance

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/events/:eventId/readiness` | Read checklist, lifecycle and required-control evaluation | Any member |
| PUT | `/events/:eventId/readiness` | Save 1–40 checklist controls in draft/rejected state | Owner/admin/venue_manager/event_manager |
| POST | `/events/:eventId/readiness/submit` | Submit when every required control is complete | Owner/admin/venue_manager/event_manager |
| PATCH | `/events/:eventId/readiness/review` | Approve or reject with review notes | Owner/admin/venue_manager |

The default checklist covers venue access, safety plan, medical cover, crew roster, critical vendor confirmation, production testing, attendee access, and incident briefing. Each item supports required/optional, pending/complete/blocked, notes and secure evidence-reference metadata. A submitted checklist is immutable until review. The creator cannot review their own submission. Rejected records may be revised and resubmitted; approved records are terminal. Every mutation emits an audit event. Evidence references do not upload or serve files.

## M10 — Venue utilization intelligence

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/venues/:venueId/utilization?from=<ISO>&to=<ISO>` | Venue-wide and per-space capacity utilization for a reporting window | Any member |

The range must be positive and no longer than 366 days. Only non-draft, non-cancelled scheduled events overlapping the window are counted; event intervals are clipped to the selected window. The response includes booked/available calendar hours, calendar utilization, expected attendee-hours, capacity utilization, and per-space breakdowns. Capacity utilization is a planning estimate based on expected attendance, not actual footfall, staffed opening hours or a guarantee of availability.


## Vendor commitment reconciliation (M11)

`GET /api/v1/events/:eventId/vendor-reconciliation` returns active vendor assignments with agreed amount, approved/paid committed amount, paid amount, proposed amount and variance. Variance is null when the agreement is missing or the linked expense currency differs. Requires an authenticated organization session. This endpoint is read-only and does not verify invoices or initiate payments.


## M13 — Incident response and independent closeout

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/events/:eventId/incident-cases?page=1&pageSize=20&status=review_pending` | Bounded incident queue | Any member |
| POST | `/events/:eventId/incident-cases` | Report a tenant-scoped case | Any member |
| GET | `/incident-cases/:id/events` | Read append-only case history | Any member |
| PATCH | `/incident-cases/:id/assign` | Assign active organization member | Owner/admin/venue_manager/event_manager |
| PATCH | `/incident-cases/:id/action` | Record immediate action | Owner/admin/venue_manager/event_manager |
| POST | `/incident-cases/:id/review-request` | Request independent review | Owner/admin/venue_manager/event_manager |
| PATCH | `/incident-cases/:id/decision` | Approve or return with rationale | Owner/admin/venue_manager/event_manager |

Case lifecycle: reported → assigned → action_recorded → review_pending → resolved; a review may return the case to reopened for reassignment and rework. Reporter and action owner cannot approve the same case. State changes use conditional status updates and return 409 for stale writes. Critical incident cases must be independently approved as resolved before event close-out. Evidence is reference metadata only; no upload or file-serving endpoint is provided.
