# BusSaathi Backend Implementation Roadmap

## Milestone Execution Plan

| Milestone | Scope | Key Deliverables | Verification Gate |
| --- | --- | --- | --- |
| **1. Inspection & Architecture** | Audit frontend & config; publish contracts | `FRONTEND_ANALYSIS.md`, `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, `SOCKET_EVENTS.md`, `IMPLEMENTATION_ROADMAP.md`, `ARCHITECTURE.md` | All contracts aligned with `frontend/src/` |
| **2. Backend Foundation** | Express + TypeScript + Zod + Prisma + ESLint/Prettier + Vitest | `backend/package.json`, `tsconfig.json`, `src/config/env.ts`, `src/app.ts`, `src/server.ts`, `GET /api/health`, error middleware | `typecheck`, `build`, `lint`, `/api/health` unit/integration tests |
| **3. Database & Authentication** | Prisma schema, migration, seed, Auth API + JWT/RBAC middleware | `prisma/schema.prisma`, `prisma/seed.ts`, `modules/auth/*`, `modules/users/*`, `/reset-password` route readiness | Auth unit & Supertest integration tests (register, login email/regNo, `/me`, reset) |
| **4. Fleet & User Management** | Phase 5 CRUD for Students, Drivers, Buses, Routes, Stops, Assignments | Feature modules `students/`, `drivers/`, `buses/`, `routes/` for `/api/admin/*` and `/api/routes/*` | Transaction, RBAC, and conflict/delete guard tests |
| **5. Trip & Live GPS Engine** | Phase 6 driver trips, smartphone GPS validation, Haversine ETA, student/admin tracking | `shared/utils/geo.ts`, `modules/tracking/eta.service.ts`, `modules/trips/*`, `modules/tracking/*` | Unit tests for Haversine/ETA/stops; integration tests for tracking isolation |
| **6. Socket.IO Real-Time Layer** | Authenticated Socket.IO rooms + GPS/status/ETA event broadcasting | `src/sockets/index.ts`, room auth, `driver:location:update` handler | Socket auth & broadcast integration tests |
| **7. Pickup Assistance & Geofence** | Phase 7 pickup request lifecycle + 2000m/1000m/500m geofence + expiry | `modules/pickup-requests/*` (`geofence.service.ts`, state machine) | State transition, duplicate prevention, geofence threshold & expiry tests |
| **8. AI Voice Announcements** | Phase 8 English/Tamil template generator + persistence + deduplication | `modules/announcements/*` | Template generation, Tamil/English output, and dedup tests |
| **9. Notifications, Reports & Jobs** | Phase 9 notifications + Phase 10 reports + background jobs | `modules/notifications/*`, `modules/reports/*`, `src/jobs/maintenance.jobs.ts` | Notification authorization, aggregation, and job unit/integration tests |
| **10. Full-Stack Integration & Verification** | Wire all frontend modules (preserving UI & demo mode) + end-to-end checks | `frontend/src/services/*.ts`, React Query/Socket hooks, integrated pages, `/reset-password` | Backend & frontend builds, typechecks, and complete automated test suites |

## Database Availability Note
- Local check found `psql`, `pg_isready`, `docker`, and `C:\Program Files\PostgreSQL` are not present on this machine.
- In Milestone 3+, we will generate valid Prisma migrations and Prisma Client, validate schema formatting, and provide deterministic repository-backed / mocked-Prisma integration tests alongside real-Postgres test support (`DATABASE_URL` when supplied), clearly reporting any live-DB step that remains pending until a PostgreSQL instance is connected.
