# BusSaathi Frontend Analysis

> Source of truth inspection covering `bussaathi/.env.example` and `bussaathi/frontend/`.

## 1. Repository & Configuration Audit

- **Project Root**: `bussaathi/`
  - `.env.example`: defines backend port (`4000`), PostgreSQL `DATABASE_URL` (`postgresql://bussaathi:change-me@localhost:5432/bussaathi?schema=public`, noted *"Required from Phase 3"*), JWT (`JWT_SECRET`, `JWT_EXPIRES_IN=12h`), `CLIENT_ORIGIN=http://localhost:5173`, `DEMO_MODE=false`, AI geofence thresholds (`AI_MONITOR_DISTANCE_M=2000`, `AI_PREPARE_DISTANCE_M=1000`, `AI_TRIGGER_DISTANCE_M=500`), telemetry & request settings (`LOCATION_STALE_SECONDS=30`, `LOCATION_MAX_ACCURACY_M=100`, `REQUEST_EXPIRY_MINUTES=90`, `LOCATION_RETENTION_DAYS=7`), and `VITE_API_URL`.
  - No root `package.json` exists.
- **Frontend Stack** (`frontend/package.json`):
  - React `^18.3.1`, TypeScript `^5.9.3`, Vite `^6.4.6`, React Router DOM `^6.30.6`
  - `@tanstack/react-query` `^5.108.4` (`staleTime: 15_000`, `retry: 1`, `refetchOnWindowFocus: false` in `src/main.tsx`)
  - `socket.io-client` `^4.8.4` (installed, currently unused)
  - `leaflet` `^1.9.4` + `react-leaflet` `^4.2.1`
  - `recharts` `^3.11.1` (installed, currently unused — intended for Admin Reports)
  - `vitest` `^5.1.2` (2 passing baseline suites: `src/utils/geo.test.ts` and `src/lib/status.test.ts`)
- **Vite Dev Proxy** (`frontend/vite.config.ts`):
  - `/api` -> `http://localhost:4000` (`changeOrigin: true`)
  - `/socket.io` -> `http://localhost:4000` (`ws: true`)
- **Frontend Environment** (`frontend/.env` and `frontend/.env.example`):
  - `VITE_DEMO_MODE=true` (switches `authApi` to `demoAuth` and tracking pages to `demoFleet`)
  - `VITE_API_URL` (empty in dev; set to API origin in production)

---

## 2. Existing Types, Utilities & Vocabularies

### `frontend/src/types/index.ts`
```ts
export type Role = "STUDENT" | "DRIVER" | "ADMIN";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string;
  registerNumber?: string;
  department?: string;
  year?: number;
}

export interface RegisterInput {
  name: string;
  email: string;
  registerNumber: string;
  department: string;
  year: number;
  phone: string;
  password: string;
}

export interface AuthResult {
  token: string;
  user: User;
}
```
`roleHome(role)` resolves to `/student`, `/driver`, or `/admin`.

### `frontend/src/lib/status.ts` (Canonical Spec Enums)
- **`TRIP_STATUS` (6 values)**:
  - `NOT_STARTED` ("Not started", neutral)
  - `ON_ROUTE` ("On route", success)
  - `APPROACHING_STOP` ("Approaching stop", info)
  - `DELAYED` ("Delayed", warning)
  - `LOCATION_UNAVAILABLE` ("Location unavailable", danger)
  - `COMPLETED` ("Completed", neutral)
- **`REQUEST_STATUS` (9 values)**:
  - `PENDING` ("Pending", warning)
  - `MONITORING` ("Monitoring", info)
  - `ANNOUNCED` ("Announced", info)
  - `ACKNOWLEDGED` ("Acknowledged", info)
  - `ACCEPTED` ("Accepted", success)
  - `REJECTED` ("Rejected", danger)
  - `CANCELLED` ("Cancelled", neutral)
  - `COMPLETED` ("Completed", success)
  - `EXPIRED` ("Expired", neutral)

### `frontend/src/utils/geo.ts`
- `LatLng`: `{ lat: number; lng: number }`
- `haversineMeters(a, b)`: great-circle distance in metres using Earth radius `6_371_008.8`.

---

## 3. Authentication & API Communication Contract

### `frontend/src/services/api.ts`
- Prepends `import.meta.env.VITE_API_URL ?? ""` to every `path`.
- Reads JWT from `localStorage` or `sessionStorage` under key `bussaathi.token`.
- Sends headers: `Content-Type: application/json`, and `Authorization: Bearer <token>` when token exists.
- Error parsing:
  - Expects `{ error: { message: string, details?: { path: string, message: string }[] } }`.
  - Throws `ApiError(res.status, data?.error?.message ?? "Request failed", data?.error?.details)`.

### `frontend/src/services/auth.ts` & `src/services/demoAuth.ts`
- `POST /api/auth/login`: `{ identifier, password }` -> `{ token, user }`. Supports case-insensitive trimmed `email` or `registerNumber`.
- `POST /api/auth/register`: `RegisterInput` -> `{ token, user }`. Creates `STUDENT` account only.
- `GET /api/auth/me`: expects `{ user: User }`.
- `POST /api/auth/forgot-password`: `{ email }` -> non-enumerating 2xx response.

### Form Validation (`frontend/src/pages/AuthPages.tsx`)
- `name`: trimmed length `>= 2`
- `email`: `/^\S+@\S+\.\S+$/`
- `registerNumber`: non-empty trimmed string
- `department`: one of `["CSE", "IT", "AI & DS", "ECE", "EEE", "Mechanical", "Civil", "Other"]`
- `year`: numeric `1`, `2`, `3`, or `4`
- `phone`: `/^[6-9]\d{9}$/` (10-digit Indian mobile number)
- `password`: `>= 8` characters with at least 1 letter (`[A-Za-z]`) and 1 digit (`\d`)

---

## 4. Existing Routes, Pages & Demo Data Structures

### Route Map (`frontend/src/routes/AppRoutes.tsx`)
- Public: `/`, `/login`, `/register`, `/forgot-password`, `/app`, `/design-system` (dev only).
- Protected (`ProtectedRoute.tsx` enforces authentication and strict `user.role === role` match):
  - **Student (`/student`)**:
    - `/student` (`StudentOverview`): assigned bus, driver, route, next stop, ETA, bus status badge, CTA to `/student/missed-bus`.
    - `/student/track` (`StudentTrack`): full-bleed `FleetMap`, ETA badge, next stop, stops away (`away`), driver avatar/plate/bus number, student's assigned stop, `"I missed my bus"` button.
    - `/student/route` (Phase 5 placeholder)
    - `/student/missed-bus` (Phase 7 placeholder)
    - `/student/notifications` (Phase 9 placeholder)
    - `/student/profile` (`ProfilePage`)
  - **Driver (`/driver`)**:
    - `/driver` (`DriverHome`): safety tip carousel, assigned bus & route summary, origin/destination stop preview, stop count, student count, `"Start trip"` CTA (currently disabled for Phase 6).
    - `/driver/bus` (Phase 5 placeholder)
    - `/driver/route` (Phase 5 placeholder)
    - `/driver/trip` (Phase 6 placeholder)
    - `/driver/voice` (Phase 8 placeholder)
    - `/driver/requests` (Phase 7 placeholder)
    - `/driver/history` (Phase 6 placeholder)
    - `/driver/profile` (`ProfilePage`)
  - **Admin (`/admin`)**:
    - `/admin` (`AdminOverview`): 7 summary KPIs (`Total students`, `Total drivers`, `Total buses`, `Total routes`, `Active trips`, `Pickup requests`, `Completed trips`).
    - `/admin/tracking` (`AdminTracking`): full-bleed `FleetMap` + searchable/filterable (`all`/`active`/`inactive`) vehicle sidebar showing bus number, driver, plate, `StatusBadge` or `Off duty`, current stop, next stop + ETA, `Boarded` vs `Total` students, and `"Track vehicle"` map focus button.
    - `/admin/students`, `/admin/drivers`, `/admin/buses`, `/admin/routes` (Phase 5 placeholders)
    - `/admin/trips` (Phase 6 placeholder)
    - `/admin/reports` (Phase 10 placeholder)

### Demo Fleet Structures (`frontend/src/services/demoFleet.ts`)
- `Stop`: `{ name: string; lat: number; lng: number }`
- `FleetRoute`: `{ id: string; name: string; stops: Stop[] }`
- `FleetBus`: `{ id: string; number: string; plate: string; driver: string; routeId: string; active: boolean; offset: number; students: number; boarded: number }`
- `LiveState`: `{ bus, route, pos: LatLng, status: TripStatusKey, prevIdx: number, nextIdx: number, distToNextM: number, etaMin: number, progress: number }`
- Sample SECE routes (`Kinathukadavu to College`, `Pollachi to College`, `Coimbatore to College`) and buses (`SECE-01`, `SECE-02`, `SECE-03`).

### Map & Styling Details (`components/map/FleetMap.tsx`, `pages/DesignSystemPage.tsx`)
- `FleetMap` accepts `routes`, `selectedRouteId`, `buses` (`{ id, pos: LatLng, label, selected }`), `focus: LatLng | null`, `studentStop: LatLng | null`.
- `DesignSystemPage` highlights bilingual voice assistant badges (`Active`, `English`, `தமிழ்`) and Tamil driver alert text (`ஓட்டுநரின் கவனத்திற்கு. பாதுகாப்பாக செயல்படவும்.`).

---

## 5. Identified Gaps, Missing Pieces & Ambiguities

1. **Missing `/reset-password` UI**: `ForgotPasswordPage` exists and calls `/api/auth/forgot-password`, but `AppRoutes.tsx` does not yet define `/reset-password?token=...`. Must be added during frontend integration.
2. **Coordinate Field Naming**: Frontend map utilities (`geo.ts`, `FleetMap.tsx`) use `{ lat, lng }`, whereas backend GPS inputs & Prisma models specify `{ latitude, longitude }`. Backend tracking DTOs can return `{ lat, lng }` on map position objects (and/or `latitude`/`longitude` on raw resources, normalized cleanly in `frontend/src/services/`).
3. **Unimplemented Placeholder Pages**: Phases 5–10 routes in `AppRoutes.tsx` render `<ComingSoon />`, and `DriverHome`, `StudentOverview`, `AdminOverview`, `StudentTrack`, and `AdminTracking` need real API + Socket.IO data binding when `VITE_DEMO_MODE=false`.
4. **Driver Voice & Browser Geolocation**: `frontend/src/hooks/` currently has only `.gitkeep`. We should add dedicated React Query + Socket.IO + browser `navigator.geolocation` + `window.speechSynthesis` hooks cleanly without altering existing design tokens or layout structure.
5. **Admin Profile Link**: `adminNav` does not include a `/admin/profile` nav item, though `dashboard()` mounts `path="profile"` for all three roles.
