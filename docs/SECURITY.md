# VenueFlow security notes — M3

## Tenant isolation
- Vendor and event-vendor assignment reads/writes always include the signed session organization ID.
- Event and vendor references are checked inside the authenticated organization before assignment.
- Vendor codes are unique per organization; event/vendor assignment pairs have a tenant-scoped unique index.
- Client-provided organization IDs are not used to select tenant scope.

## Vendor qualification
- Vendor status transitions are allow-listed; rejected vendors are terminal.
- Only approved vendors can be assigned to events.
- Approval requires verified, unexpired insurance and business-license references; catering additionally requires food-safety evidence.
- Expired documents cannot be verified. Compliance document references are opaque metadata only; the application does not upload or serve files.
- Only owner/admin/venue-manager roles can verify compliance references or approve vendors.

## Audit
- Vendor creation, document submission/verification, vendor status changes, event assignment, and assignment status changes emit audit records.
- Existing venue/event mutations continue to emit audit events.

## Limitations
This is a vendor qualification workflow, not a legal or regulatory certification service. Reviewers remain responsible for validating evidence in the separately secured document system referenced by each record. File storage, malware scanning, contract e-signature, payments, insurance verification integrations, and deployment are outside this milestone.

## M5 — Financial controls
- Budgets, expenses, vendor assignment references and audit events are organization-scoped.
- Expense approvals are role-gated and enforce the event's budget ceiling using approved and paid commitments.
- Expense currency must match the configured event budget currency; no foreign-exchange conversion is inferred.
- The ledger is an operational approval record, not a payment processor or accounting certification.

## M6 — Attendee access
- Attendee registration and check-in queries are tenant/event scoped; duplicate event/email registration is blocked by a compound unique index.
- Venue capacity and event expected attendance are both enforced at registration.
- Check-in is single-use and staff-role gated; attendee email is omitted from list responses.
- Registration codes are opaque operational references, not cryptographic credentials. Public registration, ticket sales, payments, identity verification and physical access hardware are outside scope.


## M7 — Venue asset and maintenance controls
- Asset, venue and work-order queries always include the authenticated organization ID; venue references are validated in that tenant.
- Venue-scoped asset codes and organization-scoped work-order codes have unique compound indexes.
- Lifecycle transitions are allow-listed; retired assets cannot be reactivated and assets with open work orders cannot be marked active.
- Asset and work-order mutations emit organization-scoped audit events. Work-order completion requires a resolution note.

## M8 — Event performance indicators
- Scorecard event lookup and all underlying task, crew, incident, attendee, budget and expense queries are organization-scoped.
- Scorecard values are derived from operational records and do not accept client-supplied KPI values.
- The score methodology and its weighting are returned with the result; the score is not represented as a compliance, safety or financial certification.
