# M13 — Event Incident Response & Safety Closeout

## Outcome
Coordinate event-day incidents and require documented resolution review before event operational closeout.

## Acceptance criteria
- Register tenant-scoped incidents linked to event, venue/space, and optional task/vendor assignment.
- Capture category, severity, observed timestamps, accountable owner, immediate action, and safe evidence-reference metadata.
- Enforce reported, assigned, action-recorded, review-pending, resolved, and reopened transitions.
- Require authorized resolution review with rationale; prevent reporter self-approval where reviewer roles exist.
- Block final event closeout while critical incidents remain unresolved or review-pending.
- Preserve append-only incident/audit events and protect transitions with conditional updates.
- Add bounded APIs, event incident queue/detail UI, event summary, and authorization/tenant/lifecycle tests.

## Boundaries
No emergency dispatch, medical diagnosis, emergency-service integration, attendee surveillance, or safety certification.