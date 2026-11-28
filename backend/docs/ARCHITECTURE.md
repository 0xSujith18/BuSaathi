# BusSaathi Backend Architecture

The BusSaathi backend is structured as a **feature-based modular monolith** built with Express, TypeScript, Prisma ORM, PostgreSQL, Zod, and Socket.IO.

## Directory Layout

```text
src/
├── config/                    # Validated environment variables, logger, Prisma singleton
├── shared/
│   ├── middleware/            # JWT auth, role checks, Zod validation, rate limiting, error handling
│   ├── types/                 # Express Request augmentation
│   └── utils/                 # Errors, async handler, geo math, JWT, password, email, event bus
├── modules/
│   ├── auth/                  # Register, login, profile (/me), password reset
│   ├── users/                 # Shared user lookup, sanitization, uniqueness helpers
│   ├── students/              # Student CRUD & bus/route/stop assignments
│   ├── drivers/               # Driver CRUD, assignment summary & voice preferences
│   ├── buses/                 # Bus CRUD & driver/route assignment validation
│   ├── routes/                # Routes and ordered stop management
│   ├── trips/                 # Trip lifecycle (start, active, stop state, complete, history)
│   ├── tracking/              # Live GPS ingestion, Haversine ETA engine, student & admin tracking
│   ├── pickup-requests/       # Missed-bus request workflow, state machine & geofence triggers
│   ├── announcements/         # English & Tamil driver voice announcement generation
│   ├── notifications/         # Student alerts & inbox management
│   └── reports/               # Admin dashboard metrics & analytics reports
├── sockets/                   # Authenticated Socket.IO server and room broadcasting
├── jobs/                      # Background timers (stale GPS check, request expiry, ping cleanup)
├── app.ts                     # Express configuration, /api/health, module router mounting
└── server.ts                  # HTTP + Socket.IO startup, jobs initialization, graceful shutdown
```

## Architecture Principles

1. **Feature-first modules**: Each domain owns its routes, HTTP controllers, business services, and Zod validation schemas (`<feature>.routes.ts`, `<feature>.controller.ts`, `<feature>.service.ts`, `<feature>.validation.ts`).
2. **Thin controllers**: Controllers parse request inputs and send JSON responses; business rules live in services.
3. **Direct Prisma access**: Services call `prisma` directly and reuse `@prisma/client` types rather than wrapping every model in separate repository or factory layers.
4. **Separated real-time & background lifecycles**: Socket.IO lives in `src/sockets/` and scheduled timers live in `src/jobs/`, receiving updates via the lightweight `appEvents` bus in `src/shared/utils/events.ts` to keep module dependencies acyclic.
5. **No empty placeholders**: Modules only contain the files they actively use.

## Commands

```bash
npm run dev          # Start development server with tsx watch on PORT 4000
npm run typecheck    # Run TypeScript compiler checks
npm run lint         # Run ESLint across src and tests
npm run build        # Compile TypeScript to dist/
npm test             # Run Vitest unit & integration suites
```
