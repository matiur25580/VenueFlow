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
