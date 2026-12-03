# M12 — Vendor fulfillment intelligence

## Purpose
Give venue and event managers a tenant-scoped view of vendor assignment outcomes across a selected reporting period.

## API
`GET /api/v1/vendors/fulfillment-summary?from=2026-01-01&to=2026-12-31`

Optional dates are ISO calendar dates. The default period is the previous 90 days. The maximum permitted range is 366 days. The endpoint returns at most 5,000 matching assignments; callers must narrow the date range when the cap is exceeded.

## Measures
- Total assignments, completed, declined, cancelled, invited and confirmed.
- Decided assignments are completed + declined + cancelled.
- Completion rate is completed / decided assignments. It is null when no assignments have reached a decision.
- Outstanding assignments are invited + confirmed.
- Vendors are grouped by stable vendor ID, then sorted by assignment volume.

## Interpretation and limitations
This is an assignment-outcome summary, not a punctuality, service quality, safety, compliance or satisfaction score. The data model does not currently record independently verified delivery timestamps or quality ratings, so the endpoint does not infer on-time performance. Outstanding assignments are not counted as failures. All data is filtered using the authenticated organization; client-supplied tenant identifiers are not accepted.
