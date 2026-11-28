# BusSaathi Socket.IO Events Specification

## 1. Connection & Authentication

- **Server**: Attached to the same Node HTTP server as Express (`PORT=4000`), path `/socket.io`, CORS `CLIENT_ORIGIN`.
- **Client Auth**: Send JWT via `socket.handshake.auth.token` (or `Authorization: Bearer <token>` header).
- **Rejection**: Unauthenticated, expired, malformed, or deactivated-user connections are rejected in Socket.IO middleware before joining any room.

---

## 2. Server-Controlled Rooms

Clients **cannot** join arbitrary rooms by passing IDs. Upon connection, the server derives rooms strictly from the verified JWT + current PostgreSQL assignments:

| Room Pattern | Who Joins Automatically | Purpose |
| --- | --- | --- |
| `user:<userId>` | Every authenticated user | Personal notifications, direct request updates, driver voice alerts |
| `admin:fleet` | `ADMIN` users | Fleet-wide live positions, trip lifecycle, pickup request events |
| `bus:<busId>` | Assigned `STUDENT` & assigned `DRIVER` | Bus-scoped live position, ETA, trip status, pickup updates |
| `trip:<tripId>` | Assigned `DRIVER`, assigned `STUDENT`s (if active trip exists on connect) | Active trip room |

> When a driver starts a trip, the server joins active connected sockets in `bus:<busId>` (or emits on `bus:<busId>` and `trip:<tripId>`), and upon completion stops broadcasting active location updates.

---

## 3. Client -> Server Events

### `driver:location:update` (Driver only)
- **Payload**:
  ```json
  {
    "tripId": "trip_cuid",
    "latitude": 10.835,
    "longitude": 77.01,
    "accuracy": 14,
    "timestamp": "2026-11-26T17:00:00.000Z"
  }
  ```
- **Validation & Processing**:
  1. Verify sender role is `DRIVER` and driver owns `tripId` (and trip is not `COMPLETED`).
  2. Validate coordinates (`lat` in `[-90, 90]`, `lng` in `[-180, 180]`) and `accuracy <= LOCATION_MAX_ACCURACY_M`.
  3. Persist `LocationPing`, update `Trip` live state + ETA, run proximity geofence engine for active `PickupRequest`s, and emit server events.
  4. Optional acknowledgement callback returns `{ ok: true, state }` or `{ ok: false, error }`.

### `driver:trip:started` / `driver:trip:completed`
- Supported for socket synchronization (verifies driver ownership & DB state and notifies rooms), while REST `/api/driver/trips/start` and `/complete` remain the authoritative state mutators.

---

## 4. Server -> Client Events

| Event Name | Target Rooms | Payload Summary |
| --- | --- | --- |
| `trip:location:updated` | `bus:<busId>`, `trip:<tripId>`, `admin:fleet` | `{ tripId, busId, pos: { lat, lng }, accuracyM, recordedAt, status }` |
| `trip:status:updated` | `bus:<busId>`, `trip:<tripId>`, `admin:fleet` | `{ tripId, busId, status, startedAt?, endedAt?, boardedCount? }` |
| `trip:eta:updated` | `bus:<busId>`, `trip:<tripId>`, `admin:fleet` | `{ tripId, busId, prevIdx, nextIdx, distToNextM, etaMin }` |
| `pickup:request:created` | `bus:<busId>`, `user:<studentId>`, `admin:fleet` | `{ request }` |
| `pickup:request:updated` | `bus:<busId>`, `user:<studentId>`, `admin:fleet` | `{ request }` |
| `pickup:request:announced` | `bus:<busId>`, `user:<driverId>` | `{ announcement: { id, tripId, pickupRequestId, stopId, stopName, studentName, language, announcementText, alternateLanguage, alternateText, triggerDistanceM, createdAt } }` |
| `notification:created` | `user:<userId>` | `{ notification, unreadCount }` |

---

## 5. Reconnection Strategy

- `socket.io-client` reconnects automatically with fresh JWT from `getToken()`.
- On `connect` / `reconnect`, the backend re-queries current DB assignments/active trips to ensure room membership is never stale, and the frontend invalidates relevant React Query keys (`["student","track"]`, `["driver","trip"]`, `["admin","tracking"]`, `["notifications"]`) so UI state immediately reconciles with PostgreSQL.
