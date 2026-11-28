# BusSaathi REST API Specification

## 1. Conventions

- **Base Prefix**: `/api` (proxied in Vite dev to `http://localhost:4000`).
- **Authentication**: `Authorization: Bearer <jwt>`
- **Error Envelope** (required by `frontend/src/services/api.ts`):
  ```json
  {
    "error": {
      "message": "Human-readable summary",
      "details": [{ "path": "fieldName", "message": "Validation issue" }]
    }
  }
  ```
- **User DTO** (passwordHash never included):
  `{ id, name, email, role, phone?, registerNumber?, department?, year?, isActive? }`

---

## 2. Health & Auth

- `GET /api/health` -> `{ status: "ok", database: "connected" | "disconnected", timestamp }`
- `POST /api/auth/register` (Public, student-only, rate-limited)
  - Body: `{ name, email, registerNumber, department, year, phone, password }`
  - `201`: `{ token, user }` (`role` forced to `"STUDENT"`). `409` on duplicate email or registerNumber.
- `POST /api/auth/login` (Public, rate-limited)
  - Body: `{ identifier, password }` (matches trimmed case-insensitive `email` or `registerNumber`)
  - `200`: `{ token, user }`. `401` on invalid credentials or inactive user.
- `GET /api/auth/me` (Authenticated)
  - `200`: `{ user }` (preserves `frontend/src/services/auth.ts` contract).
- `POST /api/auth/forgot-password` (Public, rate-limited)
  - Body: `{ email }` -> `200`: `{ message: "If an account exists, a reset link has been sent." }` (non-enumerating).
- `POST /api/auth/reset-password` (Public, rate-limited)
  - Body: `{ token, password }` -> `200`: `{ message: "Password updated successfully." }`.

---

## 3. Admin Management APIs (`ADMIN` only)

### Students
- `GET /api/admin/students?search=&department=&year=&assigned=&page=1&limit=20` -> `{ items, total, page, limit }`
- `GET /api/admin/students/:id` -> `{ student }`
- `POST /api/admin/students` -> `{ student }`
- `PATCH /api/admin/students/:id` -> `{ student }` (profile/active status)
- `PATCH /api/admin/students/:id/assignment` -> `{ busId, routeId, stopId }` (or `null` to unassign) -> `{ assignment }`
- `DELETE /api/admin/students/:id` -> `{ deleted: true }`

### Drivers
- `GET /api/admin/drivers?search=&available=&page=1&limit=20` -> `{ items, total, page, limit }`
- `GET /api/admin/drivers/:id` -> `{ driver }`
- `POST /api/admin/drivers` -> `{ name, email, phone, password, employeeId?, preferredLanguage? }` -> `{ driver }`
- `PATCH /api/admin/drivers/:id` -> `{ driver }`
- `DELETE /api/admin/drivers/:id` -> `{ deleted: true }` (blocked with `409` if driver has active trip or assigned bus unless unassigned/inactive)

### Buses
- `GET /api/admin/buses?search=&active=&page=1&limit=20` -> `{ items, total, page, limit }`
- `GET /api/admin/buses/:id` -> `{ bus }`
- `POST /api/admin/buses` -> `{ number, plate, capacity, assignedDriverId?, assignedRouteId?, isActive? }` -> `{ bus }`
- `PATCH /api/admin/buses/:id` -> `{ bus }`
- `DELETE /api/admin/buses/:id` -> `{ deleted: true }` (blocked with `409` if active trip or student assignments exist)

### Routes & Stops
- `GET /api/routes` (Authenticated all roles) -> `{ routes }` (ordered stops included)
- `GET /api/routes/:id` (Authenticated all roles) -> `{ route }`
- `POST /api/admin/routes` -> `{ name, description?, stops?: [{ name, latitude, longitude, sequence? }] }` -> `{ route }`
- `PATCH /api/admin/routes/:id` -> `{ route }`
- `DELETE /api/admin/routes/:id` -> `{ deleted: true }` (blocked if buses/assignments reference it)
- `POST /api/admin/routes/:routeId/stops` -> `{ name, latitude, longitude, sequence? }` -> `{ stop }`
- `PATCH /api/admin/stops/:id` -> `{ name?, latitude?, longitude?, sequence? }` -> `{ stop }` (transactional re-ordering)
- `DELETE /api/admin/stops/:id` -> `{ deleted: true }` (transactional re-sequencing; blocked if student assignment or pending pickup request references stop)

---

## 4. Driver Trips, GPS & Voice (`DRIVER` only)

- `GET /api/driver/assignment` -> `{ bus, route, studentCount }` (driver's assigned bus & ordered route stops)
- `PATCH /api/driver/preferences` -> `{ preferredLanguage: "ENGLISH" | "TAMIL" }` -> `{ preferredLanguage }`
- `POST /api/driver/trips/start` -> Body: `{ direction?: "PICKUP" | "DROP" }` -> `201`: `{ trip }`
- `POST /api/driver/trips/:tripId/location` -> Body: `{ latitude, longitude, accuracy, timestamp? }` -> `{ trip, telemetry }`
- `POST /api/driver/trips/:tripId/stop` -> Body: `{ boardedCount? }` or stop/pause action -> `{ trip }` (also supports `POST /api/driver/trips/:tripId/complete` for completing trip)
- `POST /api/driver/trips/:tripId/complete` -> `{ trip }`
- `GET /api/driver/trips/active` -> `{ trip: ActiveTripState | null }`
- `GET /api/driver/trips/history?page=1&limit=20` -> `{ items, total }`
- `GET /api/driver/pickup-requests?tripId=` -> `{ requests }`
- `PATCH /api/driver/pickup-requests/:id/acknowledge` -> `{ request }`
- `PATCH /api/driver/pickup-requests/:id/accept` -> `{ request }`
- `PATCH /api/driver/pickup-requests/:id/reject` -> `{ request }`
- `PATCH /api/driver/pickup-requests/:id/complete` -> `{ request }`
- `GET /api/driver/voice-announcements?tripId=` -> `{ announcements }`
- `PATCH /api/driver/voice-announcements/:id/status` -> Body: `{ status: "DELIVERED" | "FAILED" }` -> `{ announcement }`

---

## 5. Student Tracking, Pickup Requests & Notifications (`STUDENT` only)

- `GET /api/student/overview` -> `{ assignment, activeTripSummary }`
- `GET /api/student/track` -> `{ assigned: boolean, bus, driver, route, myStop, trip, liveState }`
  - `liveState` (when active trip exists): `{ pos: { lat, lng } | null, status, prevIdx, nextIdx, distToNextM, etaMin, away, lastLocationAt, accuracyM }`
- `GET /api/student/route` -> `{ bus, route, myStop }`
- `POST /api/student/pickup-requests` -> Body: `{ stopId, tripId? }` -> `201`: `{ request }`
- `GET /api/student/pickup-requests` -> `{ requests }`
- `GET /api/student/pickup-requests/:id` -> `{ request }`
- `PATCH /api/student/pickup-requests/:id/cancel` -> `{ request }`
- `GET /api/student/notifications?page=1&limit=30` -> `{ notifications, unreadCount }`
- `GET /api/student/notifications/unread-count` -> `{ unreadCount }`
- `PATCH /api/student/notifications/:id/read` -> `{ notification }`
- `PATCH /api/student/notifications/read-all` -> `{ updatedCount }`

---

## 6. Admin Fleet Tracking & Reporting (`ADMIN` only)

- `GET /api/admin/dashboard` -> `{ totalStudents, totalDrivers, totalBuses, totalRoutes, activeTrips, pickupRequests, completedTrips }`
- `GET /api/admin/tracking?search=&filter=all|active|inactive` -> `{ vehicles: AdminTrackedVehicle[] }`
  - `AdminTrackedVehicle`: `{ bus: { id, number, plate, capacity, active, students, boarded }, driver, route, trip, liveState }`
- `GET /api/admin/tracking/:busId` -> `{ vehicle: AdminTrackedVehicle }`
- `GET /api/admin/trips?status=&busId=&from=&to=&page=1&limit=20` -> `{ items, total }`
- `GET /api/admin/reports/overview?from=&to=` -> `{ summary, tripsByDay, requestsByStatus, busUtilization }`
- `GET /api/admin/reports/trips?from=&to=` -> `{ totals, avgDurationMin, byStatus, byRoute, recent }`
- `GET /api/admin/reports/buses?from=&to=` -> `{ buses }`
- `GET /api/admin/reports/students` -> `{ total, assigned, unassigned, byDepartment, byYear, byRoute }`
