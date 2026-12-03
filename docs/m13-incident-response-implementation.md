# M13 — Event Incident Response & Safety Closeout

## Delivered workflow

M13 adds a separate incident-case register alongside the earlier lightweight event incident log. Cases are bound to the authenticated organization and an existing event/venue/space; clients never supply an organization identifier.

Lifecycle: `reported → assigned → action_recorded → review_pending → resolved`. A reviewer may return a case to `reopened`, which can be reassigned. All state-changing operations use a status predicate so concurrent stale writes return HTTP 409.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/events/:eventId/incident-cases?page=1&pageSize=20&status=review_pending` | Bounded, tenant-scoped queue |
| POST | `/events/:eventId/incident-cases` | Report an incident |
| GET | `/incident-cases/:id/events` | Read append-only case history |
| PATCH | `/incident-cases/:id/assign` | Assign an active organization member |
| PATCH | `/incident-cases/:id/action` | Record accountable immediate action |
| POST | `/incident-cases/:id/review-request` | Submit action for independent review |
| PATCH | `/incident-cases/:id/decision` | Approve or return for rework with rationale |

Incident fields include category, severity, title, description, observed time, venue/space derived from the event, immediate action, and optional evidence-reference metadata. Evidence references are not uploaded, fetched, or served by this API.

## Controls

- Reporter and action owner cannot approve the resolution.
- Only owner/admin/venue manager/event manager roles can assign, record actions, request review, or decide.
- Assignees must be members of the authenticated organization.
- Tenant scope is derived from the signed bearer session on every query and write.
- Review rationale is mandatory; history records actor, event type, status transition, details, and timestamp.
- Critical cases must be independently approved as resolved before post-event closeout is accepted.
- List pagination is bounded to 100 items; history reads are bounded to 200 events.

## Verification boundary

Policy unit tests cover lifecycle transitions and reviewer separation. API/database integration and multi-user browser verification must still be run against a configured MongoDB environment before treating the milestone as production-ready. This workflow is incident recordkeeping and review, not emergency dispatch, medical diagnosis, statutory safety certification, or emergency-service integration.
