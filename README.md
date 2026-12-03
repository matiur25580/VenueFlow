# VenueFlow

**Enterprise Venue & Event Operations Management Platform**

VenueFlow helps multi-site venue operators and event producers coordinate venues, spaces, event schedules, qualified suppliers, and operational commitments from a tenant-scoped workspace.

## Delivered capabilities

- Organization registration and sign-in with salted scrypt password hashes and signed, expiring access tokens
- Organization-scoped venue and space register with unique venue codes and capacity validation
- Event scheduling with attendance validation, space-overlap prevention, and guarded event lifecycle
- Vendor onboarding, service categories, risk tiers, compliance evidence-reference metadata, and controlled approval
- Event vendor assignments with service scope, optional agreed amount/currency, and guarded confirmation/close-out
- Tenant-scoped audit history and dashboard summaries
- Responsive React operations console

## Technology

- **Web:** React, TypeScript, Vite
- **API:** Node.js, Express, TypeScript
- **Data:** MongoDB, Mongoose
- **Validation:** Zod
- **Security baseline:** Helmet, CORS, scrypt password hashing, HMAC-signed expiring access tokens
- **Quality:** Vitest, TypeScript checks, GitHub Actions
- **Runtime:** Docker Compose

## Requirements

- Node.js 22+
- MongoDB 7+

## Local development

1. Copy `.env.example` to `.env` and replace `JWT_SECRET` with a random secret of at least 32 characters.
2. Run `npm install`.
3. Start MongoDB (or run `docker compose up -d mongo`).
4. Run `npm run dev`.

API base: `http://localhost:4100/api/v1`; client: `http://localhost:5174`.

## Validation

```bash
npm run typecheck
npm test
npm run build
```

## Milestone roadmap

- **M1 — Enterprise foundation:** completed and merged. React/TypeScript + Express/TypeScript workspaces, MongoDB/Mongoose connection, validated environment, security headers, CORS, health endpoint, Docker Compose, and CI.
- **M2 — Venue and event operations:** completed and merged. Organization identity, venue/space register, event scheduling, capacity validation, overlap prevention, event lifecycle, audit events, dashboard summaries, and responsive operations UI.
- **M3 — Vendor qualification and event partners:** completed and merged. Vendor register, compliance evidence metadata and verification, compliance-gated approval, event vendor assignments, lifecycle controls, audit history, and partner operations UI. Vendor register, service categories/risk tiers, evidence-reference metadata, document verification, compliance-gated approval, event assignments, assignment lifecycle, audit events, and vendor operations UI.
- **M4 — Event delivery and crew operations:** completed and merged. Event run sheets and timelines, tenant-scoped crew/shift scheduling, task execution, event incident response, and gated post-event close-out.
- **M5 — Event financial controls:** tenant-scoped event budgets, expense register, currency matching, budget-cap approval guardrails, committed/paid spend summary, and audit history.
- **M6 — Attendee registration and access:** capacity-limited attendee registration, unique access codes, paged attendee register, one-time staff check-in, cancellation, access summaries, and audit history.

## M3 — Vendor qualification and event partners

Vendors begin in onboarding and capture legal/contact details, service categories, and risk tier. Authorized reviewers add evidence-reference metadata and verify document records. Approval requires valid, verified insurance and business-license evidence; catering vendors also require food-safety evidence. Only approved vendors can be assigned to nonterminal events. Assignments record service scope, optional agreed amount/currency, and progress through invited, confirmed, and completed or terminal decline/cancellation states.

Evidence references are metadata only. The application does not upload or serve files; actual evidence must live in a separately secured document system. This workflow does not provide legal certification, payment processing, contract e-signature, or automated insurance verification.

## Security and operational boundaries

Tenant IDs come from the signed session and are used for every vendor/event lookup. Cross-organization references are rejected. Passwords are stored with Node.js scrypt and a per-user random salt. Access tokens expire after eight hours. Configure a unique high-entropy JWT secret before any shared environment. MongoDB transactions require a replica set; if transactions are unavailable, registration fails safely without issuing a partial session. Deployment and production infrastructure remain operator-controlled.


## M4 — Event delivery and crew operations

Event teams can maintain a run sheet with event brief, access notes, emergency contact, and assigned timeline entries. Managers can schedule organization members into event duties and shifts; members can confirm and check in/out of their own shifts. Delivery tasks support priorities, due times, assignment, and a guarded execution lifecycle. Any member can report an event incident; managers assign, triage, resolve with notes, and close it. A one-time post-event close-out requires the event to be completed, all tasks terminal, crew checked out/cancelled, incidents closed, and every checklist item complete.

All records are scoped to the authenticated organization. Member references are validated against that organization; clients cannot supply an organization ID as authority. No staffing notifications, automatic scheduling, external incident response, or production deployment is claimed.


## M7 — Venue asset lifecycle and maintenance
- Tenant- and venue-scoped asset register with unique venue asset codes, category, serial/manufacturer metadata, criticality, location, and lifecycle state.
- Guarded active → maintenance/retired and maintenance → active/retired transitions; retired assets are terminal.
- Maintenance work orders with unique operational codes, priority, due date, lifecycle, resolution notes, and append-only audit events.
- Creating a work order moves an active asset into maintenance; reactivation is blocked while open work orders remain.
- The register is operational inventory, not a live equipment telemetry, warranty, procurement, or statutory inspection system.

## M8 — Event performance intelligence
- Tenant-scoped event scorecard derived from delivery tasks, crew close-out, incident closure, attendee check-in, and approved/paid expenses.
- Explainable deterministic score: task completion 35%, crew close-out 20%, incident closure 25%, attendance vs expected 20%; attendance contribution is capped at 100%.
- Exposes underlying rates, counts, budget utilization, paid/committed spend, and methodology. Missing budget is reported as unavailable.
- Scorecards are operational indicators, not financial statements, safety certification, customer-satisfaction measurement, or predictive analytics.


## M9 — Event readiness governance
- Tenant-scoped operational readiness checklist for venue access, safety, medical cover, crew, critical vendors, production checks, attendee access and incident briefing.
- Required/optional controls, pending/complete/blocked states, and secure evidence-reference metadata.
- Submission is blocked until all required controls are complete; submitted records require an independent reviewer and written decision rationale.
- Draft → submitted → approved/rejected lifecycle with audit events. Rejected records can be revised and resubmitted; approved records are terminal.
- This is an operational control checklist, not a legal safety certification or file-storage service.

## M10 — Venue and space utilization intelligence
- Tenant-scoped venue utilization over a caller-selected ISO date-time range (maximum 366 days).
- Venue-wide and per-space booked hours, available calendar hours, calendar utilization, expected attendee-hours and capacity utilization.
- Draft and cancelled events are excluded; event windows are clipped to the selected reporting period.
- Capacity utilization is a planning estimate from expected attendance and configured capacity, not measured footfall or actual staffed opening-hour utilization.


## M11 — Vendor commitment reconciliation
- Tenant-scoped, read-only event vendor reconciliation joining active vendor assignments to their linked expenses.
- Compares recorded agreed amount with approved/paid committed amount and separately exposes paid and proposed totals.
- Explicitly reports missing agreements and currency mismatches without inventing a variance.
- Operational reconciliation only; no invoice verification, accounts payable, payment execution or accounting integration.
