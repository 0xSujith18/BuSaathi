# BusSaathi

**Your Bus, Your Time, Your Companion.**

Smart campus transportation management and live bus tracking platform built for **Sri Eshwar College of Engineering (SECE)** by **Campus2Cloud Crew**.

---

## Repository Structure

```text
bussaathi/
├── frontend/                  # React 18 + TypeScript + Vite + Tailwind + Leaflet + Socket.IO Client
├── backend/                   # Node.js + Express + TypeScript + Prisma + PostgreSQL + Socket.IO
│   ├── docs/                  # API, database, socket, and backend architecture specs
│   ├── prisma/                # Prisma schema, SQL migrations, and database seed script
│   ├── src/
│   │   ├── modules/           # Feature-based domain modules (auth, users, students, drivers, ...)
│   │   ├── shared/            # Shared middleware, Express types, and utilities
│   │   ├── sockets/           # Authenticated Socket.IO gateway & room management
│   │   ├── jobs/              # Background maintenance timers
│   │   ├── config/            # Env validation, logger, and Prisma singleton
│   │   ├── app.ts             # Express application & module route mounting
│   │   └── server.ts          # HTTP server, Socket.IO, jobs bootstrap & graceful shutdown
│   └── tests/                 # Vitest unit and Supertest/Socket.IO integration tests
├── package.json               # Root convenience scripts (delegates to frontend & backend)
├── .env.example               # Shared environment variable reference
└── .gitignore
```

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Socket.IO Client, Leaflet
- **Backend**: Node.js, Express, TypeScript, PostgreSQL, Prisma ORM, Socket.IO, Zod, JWT, bcrypt

## Backend Architecture

The backend follows a **feature-based modular monolith**:

- Each feature lives under `backend/src/modules/<feature>/` (`auth`, `users`, `students`, `drivers`, `buses`, `routes`, `trips`, `tracking`, `pickup-requests`, `announcements`, `notifications`, `reports`).
- Standard module files (created only when needed): `<feature>.routes.ts`, `<feature>.controller.ts`, `<feature>.service.ts`, `<feature>.validation.ts`.
- Services query **Prisma directly** using generated types from `@prisma/client` without unnecessary repository or factory layers.
- Cross-cutting middleware (`authenticate`, `requireRoles`, `validate`, `errorHandler`, `authRateLimiter`) and helpers (`errors`, `geo`, `jwt`, `password`, `email`, `events`) live in `backend/src/shared/`.

See [backend/docs/ARCHITECTURE.md](backend/docs/ARCHITECTURE.md) for detailed backend design notes.

## Documentation

- [Backend Architecture](backend/docs/ARCHITECTURE.md)
- [API Specification](backend/docs/API_SPECIFICATION.md)
- [Database Design](backend/docs/DATABASE_DESIGN.md)
- [Socket.IO Events](backend/docs/SOCKET_EVENTS.md)
- [Frontend Analysis](backend/docs/FRONTEND_ANALYSIS.md)
- [Implementation Roadmap](backend/docs/IMPLEMENTATION_ROADMAP.md)

---

## Getting Started

### Public demo (static sample data)

The frontend can be deployed as a browser-only demo without PostgreSQL or the backend:

```bash
cd frontend
npm install
VITE_DEMO_MODE=true npm run build
```

Publish the generated `frontend/dist/` directory to any static web host and configure that host to
serve `index.html` for client-side routes. The demo uses fictional accounts and illustrative
tracking data; it does not create real accounts, send email, persist bookings, or provide live
dispatch/GPS. Do not enter real personal information. Demo sign-in buttons on the login page provide
the sample credentials.

The demo has Student, Parent, Driver, and Administrator sample sign-ins. Parent tools show a linked
fictional student, simulated bus tracking, child and emergency-contact details, notifications, and
absence notices. An absence notice appears in the demo driver's requests view for the selected date;
it does not alter a route or dispatch a real bus. Demo role data and changes exist only in the current
browser session and reset on reload. The student demo also includes route-stop search, pickup-request
and notification filters, a sample timetable, expandable ride-history records with CSV export, and
session-only reminder controls. Timetable, ride-history, route-progress, passenger counts, attendance,
and locations are illustrative; exported CSV files contain sample data only.

Parent authentication, guardian-to-student verification, secure child data access, persistent absence
notices, and notifications to real drivers are not implemented by the public demo. These require
backend role/authorization support and transport-operator policies before production use.

For a real campus deployment, use the backend setup below with a managed PostgreSQL database,
HTTPS, and deployment-specific secrets. Set `VITE_DEMO_MODE=false` and configure `VITE_API_URL` to
the deployed API origin; a static demo build is not a substitute for a live transport service.

### 1. Environment Configuration

Copy the environment templates and fill in local values:

- Backend: copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and `JWT_SECRET` (at least 32 characters).
- Frontend: copy `frontend/.env.example` to `frontend/.env` (`VITE_DEMO_MODE=false` to connect to the live backend; `VITE_DEMO_MODE=true` for standalone demo data).

### 2. Backend Setup & Startup

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev
# Set SEED_DEFAULT_PASSWORD in backend/.env or environment, then seed:
npm run prisma:seed
npm run dev
```

The backend API and Socket.IO server run on `http://localhost:4000`.

### 3. Frontend Setup & Startup

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173` and proxies `/api` and `/socket.io` requests to `http://localhost:4000` in development.

### 4. Root Scripts

From `bussaathi/`, you can also run commands across both packages without duplicating dependencies:

```bash
npm run dev:backend
npm run dev:frontend
npm run typecheck
npm run lint
npm test
npm run build
```
