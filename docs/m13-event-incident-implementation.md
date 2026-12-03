# M13 implementation — Event incident response and safety closeout

## API and workflow
- `GET /api/v1/incidents?page=1&pageSize=25&status=review_pending` — bounded tenant incident queue.
- `GET /api/v1/incident-owners` — organization-scoped owner directory.
- `POST /api/v1/events/:eventId/incident-reports` — record category, severity, observed time, venue/space, optional task/vendor assignment, accountable owner and evidence references.
- `PATCH /api/v1/incidents/:id/assignment` — assign or reassign accountable ownership.
- `PATCH /api/v1/incidents/:id/action` and `POST /api/v1/incidents/:id/submit-review` — record immediate action and submit for resolution review.
- `PATCH /api/v1/incidents/:id/review` — independent resolve/reopen decision with rationale.
- `GET /api/v1/incidents/:id/events` — append-only incident event history.

## Safeguards
- Organization context comes from the signed session; event, venue, owner, task and vendor-assignment references are checked within that organization.
- Lifecycle transitions use status/version compare-and-set updates.
- The reporter cannot independently approve their own incident resolution.
- Evidence references are bounded identifiers; no upload or arbitrary external URL support is added.
- Event completion is blocked while any critical incident remains unresolved or review-pending.
- Legacy incident routes and records remain compatible.

## Boundaries
This is event-operations tracking. It does not provide emergency dispatch, medical diagnosis, attendee surveillance or safety certification.

## Verification
Pure policy tests cover lifecycle transitions, independent review and critical-incident closeout blocking. Full CI and database-backed API integration tests are required before merge.
