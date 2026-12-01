# VenueFlow

Enterprise venue and event operations management for multi-site operators, event producers, vendors, and operations teams.

## M1 foundation
- React + TypeScript + Vite client and Express + TypeScript API in npm workspaces.
- MongoDB/Mongoose connection lifecycle, validated environment, security headers, CORS, health endpoint, Docker Compose, and CI.

## M2 venue and event operations
- Organization registration and sign-in with salted scrypt password hashes and signed, expiring access tokens.
- Organization-scoped venue and space registry with unique venue codes, capacity validation, and venue status.
- Event scheduling against registered spaces, attendance-capacity validation, overlap prevention for confirmed bookings, and guarded event lifecycle transitions.
- Role-gated operations, tenant-bound resource lookups, append-only audit records, dashboard summaries, and a responsive operations console.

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
`npm run typecheck`, `npm test`, and `npm run build`.

## Security and operational boundaries
Access tokens expire after eight hours. Passwords are stored using Node.js scrypt with a per-user random salt. Tenant IDs are derived from the signed session, never request bodies. The initial registration flow creates an organization owner; organization invitations, refresh-token rotation, external identity providers, secure file storage, vendor/staff directories, incident workflows, and production deployment are later milestones. Configure a unique high-entropy JWT secret before any shared environment. MongoDB transactions require a replica set; if transactions are unavailable, registration fails safely without issuing a partial session.
