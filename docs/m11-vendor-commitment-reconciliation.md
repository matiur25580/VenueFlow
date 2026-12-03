# M11 — Vendor commitment reconciliation

## Outcome
Provide an explainable, read-only reconciliation view for vendor assignments by comparing the agreed amount recorded on an event assignment with approved and paid expenses linked to that exact assignment.

## API
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/events/:eventId/vendor-reconciliation` | Reconcile active event vendor assignments against linked expenses |

## Measures
- Committed amount includes approved and paid expenses.
- Paid amount includes only paid expenses.
- Proposed expenses are shown separately and excluded from committed amount.
- Variance is agreed amount minus committed amount.
- Missing agreements and currency mismatches return a null variance with an explicit status.
- Declined and cancelled assignments are excluded.

## Security
The event, assignments and expenses are constrained by the authenticated organization from the signed access token. Expense records are joined only when their vendor assignment belongs to the same event and organization.

## Boundaries
This is an operational reconciliation view, not invoice verification, accounts payable, proof of payment, tax calculation, contract interpretation or external accounting integration. A positive or negative variance is not an automatic payment or dispute decision.
