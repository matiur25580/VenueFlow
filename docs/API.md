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
