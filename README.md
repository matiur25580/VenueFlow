# VenueFlow

**Enterprise Venue & Event Operations Management Platform**

VenueFlow brings venue teams, event producers, vendors, staff, equipment, schedules, seating plans, budgets, and operational incidents into one coordinated workspace.

## M1 — Enterprise foundation
- React + TypeScript + Vite client workspace
- Node.js + Express + TypeScript API
- MongoDB + Mongoose configuration and lifecycle
- Validated environment variables and secure HTTP defaults
- Versioned API and health endpoint
- Docker development services and GitHub Actions CI

## M2 — Venue and event operations
Planned: tenant-aware identity and permissions, venue/space inventory, event scheduling, vendor and staff coordination, resource allocation, run-of-show workflows, incident reporting, and operational dashboards.

## Local setup
1. Copy .env.example to .env.
2. Run npm install.
3. Start MongoDB locally or with docker compose up mongo -d.
4. Run npm run dev.

API health: http://localhost:4100/api/v1/health  
Web client: http://localhost:5174

## Validation
Run npm run typecheck, npm test, and npm run build.

Production deployment and infrastructure provisioning remain operator-controlled.
