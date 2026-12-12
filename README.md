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

1. Copy `.env.example` to `.env` for local development. Its JWT secret is a development placeholder only. Production startup rejects a missing secret, the built-in development fallback, and recognizable placeholder values. Set `JWT_SECRET` to a unique, randomly generated secret of at least 32 characters in your production secret manager; never commit it or reuse the example value.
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

Tenant IDs come from the signed session and are used for every vendor/event lookup. Cross-organization references are rejected. Passwords are stored with Node.js scrypt and a per-user random salt. Access tokens expire after eight hours. Configure a unique high-entropy JWT secret before any shared environment. Production startup fails closed when `JWT_SECRET` is missing, shorter than 32 characters, the built-in development fallback, or a recognizable placeholder. MongoDB transactions require a replica set; if transactions are unavailable, registration fails safely without issuing a partial session. Deployment and production infrastructure remain operator-controlled.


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

---

## Product brief and intended users
VenueFlow supports venue groups, event producers, venue managers, operations coordinators, supplier managers, crew leads, finance teams and attendee-access staff. It connects event scheduling and venue capacity with vendor qualification, delivery operations, maintenance, attendee access, financial controls and readiness review.

## Enterprise capability map
- Tenant-scoped venue/space registry and conflict-aware event scheduling.
- Vendor onboarding, evidence-reference metadata and compliance-gated approval.
- Event run sheets, crew shifts, delivery tasks, incident response and guarded close-out.
- Budget/expense controls, attendee registration and one-time access check-in.
- Independent readiness review, event scorecards and venue utilization reporting.
- Venue asset lifecycle and maintenance work orders with audit history.

## Architecture and quality
React/TypeScript/Vite, Express/TypeScript and MongoDB/Mongoose with Zod validation and server-side tenant authorization. Preserve currency consistency, guarded lifecycle transitions, independent approvals and actor-attributed audit events. Run typecheck, tests and build scripts; verify CI independently.

## Security and operational boundaries
Evidence references are metadata only unless a separately secured document integration exists. Financial summaries are operational records, not audited accounts or payment settlement. Capacity utilization is an estimate, not measured footfall. Readiness is not statutory safety certification. Apply least privilege, secure secrets, TLS, backups, monitoring and independent security review before production.

## Illustrative dashboard gallery
The following 12 vertically arranged panels are **illustrative mockups** with fictional venues, events and metrics. They are not captured production screens or live booking/payment integrations.

![VenueFlow twelve illustrative dashboard screens](docs/assets/dashboard-gallery.svg)

1. **Venue operations overview** — Multi-venue workload, upcoming events and readiness.
2. **Venue and space portfolio** — Capacity, facilities, availability and operational state.
3. **Event calendar and conflicts** — Schedule windows, room allocation and overlap prevention.
4. **Vendor qualification workspace** — Supplier categories, evidence references and reviewer decisions.
5. **Crew and run-sheet operations** — Run sheets, shifts, assigned tasks and close-out checks.
6. **Event incident response** — Incident triage, owner assignment and resolution history.
7. **Asset maintenance register** — Venue assets, maintenance work orders and lifecycle.
8. **Event financial controls** — Budgets, expenses, currency matching and spend controls.
9. **Attendee registration and check-in** — Registration capacity, access codes and one-time check-in.
10. **Readiness approval board** — Required controls, evidence metadata and independent review.
11. **Event performance scorecards** — Deterministic delivery indicators and score methodology.
12. **Venue utilization intelligence** — Booked hours, calendar utilization and capacity estimates.

## Roadmap and production readiness
The milestone sections above remain authoritative for delivered functionality. Future candidates include secure evidence storage, payment-provider integration, messaging/notification delivery, external ticketing/CRM connectors, accessibility validation, observability and disaster-recovery exercises. These are not claimed as implemented.
