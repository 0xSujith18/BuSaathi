# BusSaathi Database Design (PostgreSQL + Prisma)

## 1. Design Principles

- Normalized relational schema in PostgreSQL managed via Prisma ORM.
- Strict enforcement of frontend spec enums (`Role`, `TripStatus`, `PickupRequestStatus`).
- Foreign keys, cascading deletes where owned (e.g., `Stop` -> `Route`, `LocationPing` -> `Trip`, `Notification` -> `User`), and protective restrictions (`Restrict`) on active fleet references.
- Partial unique indexes (applied in SQL migration) to enforce business invariants that standard Prisma `@@unique` cannot express:
  1. At most **one active trip per bus** (`status <> 'COMPLETED'`).
  2. At most **one active pickup request per student per trip** (`status IN ('PENDING','MONITORING','ANNOUNCED','ACKNOWLEDGED','ACCEPTED')`).

---

## 2. Enums

```prisma
enum Role {
  STUDENT
  DRIVER
  ADMIN
}

enum TripStatus {
  NOT_STARTED
  ON_ROUTE
  APPROACHING_STOP
  DELAYED
  LOCATION_UNAVAILABLE
  COMPLETED
}

enum TripDirection {
  PICKUP
  DROP
}

enum PickupRequestStatus {
  PENDING
  MONITORING
  ANNOUNCED
  ACKNOWLEDGED
  ACCEPTED
  REJECTED
  CANCELLED
  COMPLETED
  EXPIRED
}

enum VoiceLanguage {
  ENGLISH
  TAMIL
}

enum VoiceAnnouncementStatus {
  QUEUED
  DELIVERED
  FAILED
}

enum NotificationType {
  TRIP_STARTED
  BUS_APPROACHING
  BUS_ARRIVED
  REQUEST_SUBMITTED
  REQUEST_ACCEPTED
  REQUEST_REJECTED
  REQUEST_COMPLETED
  REQUEST_EXPIRED
  SYSTEM
}
```

---

## 3. Entities & Relationships

### `User`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK (`cuid()`) | |
| `name` | `String` | Not null | |
| `email` | `String` | Unique | Stored trimmed & lowercased |
| `passwordHash` | `String` | Not null | bcrypt hash (never returned in API responses) |
| `role` | `Role` | Not null | Single role per user (`STUDENT \| DRIVER \| ADMIN`) |
| `phone` | `String?` | Nullable | 10-digit mobile for students/drivers |
| `registerNumber` | `String?` | Unique, Nullable | Student register number (stored uppercase/trimmed; case-insensitive lookup) |
| `department` | `String?` | Nullable | Student department |
| `year` | `Int?` | Nullable | Student academic year (1–4) |
| `isActive` | `Boolean` | Default `true` | Admin deactivation support |
| `createdAt` | `DateTime` | Default `now()` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `PasswordResetToken`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `userId` | `String` | FK -> `User.id` (`Cascade`) | |
| `tokenHash` | `String` | Unique | SHA-256 hash of single-use random token |
| `expiresAt` | `DateTime` | Indexed | |
| `usedAt` | `DateTime?` | Nullable | Marked upon consumption |
| `createdAt` | `DateTime` | Default `now()` | |

### `DriverProfile`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `userId` | `String` | Unique FK -> `User.id` (`Cascade`) | Only for `DRIVER` users |
| `employeeId` | `String?` | Unique, Nullable | Transport office ID |
| `preferredLanguage` | `VoiceLanguage` | Default `ENGLISH` | Controls AI voice announcement language |
| `isAvailable` | `Boolean` | Default `true` | |
| `createdAt` | `DateTime` | Default `now()` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

> **Normalization Note**: Rather than maintaining duplicate bidirectional foreign keys (`DriverProfile.assignedBusId` AND `Bus.assignedDriverId`), `Bus.assignedDriverId` holds the single `@unique` FK to `User` (`DriverProfile` links via `User`), and API responses expose `assignedBusId` on driver DTOs. This prevents drift between two FKs.

### `Bus`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `number` | `String` | Unique | e.g., `"SECE-01"` |
| `plate` | `String` | Unique | e.g., `"TN 38 AB 1201"` |
| `capacity` | `Int` | Default `50` | Max seating capacity |
| `assignedDriverId` | `String?` | Unique FK -> `User.id` (`SetNull`) | |
| `assignedRouteId` | `String?` | FK -> `Route.id` (`SetNull`) | |
| `isActive` | `Boolean` | Default `true` | |
| `createdAt` | `DateTime` | Default `now()` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `Route`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `name` | `String` | Unique | |
| `description` | `String?` | Nullable | |
| `isActive` | `Boolean` | Default `true` | |
| `createdAt` | `DateTime` | Default `now()` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `Stop`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `routeId` | `String` | FK -> `Route.id` (`Cascade`) | |
| `name` | `String` | Not null | |
| `latitude` | `Float` | Not null | |
| `longitude` | `Float` | Not null | |
| `sequence` | `Int` | Not null | 1-based deterministic stop order (`@@unique([routeId, sequence])`) |
| `createdAt` | `DateTime` | Default `now()` | |

### `StudentAssignment`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `studentId` | `String` | Unique FK -> `User.id` (`Cascade`) | |
| `busId` | `String` | FK -> `Bus.id` (`Restrict`) | |
| `routeId` | `String` | FK -> `Route.id` (`Restrict`) | Must match bus route or valid route |
| `stopId` | `String` | FK -> `Stop.id` (`Restrict`) | Must belong to `routeId` |
| `assignedAt` | `DateTime` | Default `now()` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `Trip`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `busId` | `String` | FK -> `Bus.id` (`Restrict`) | Partial unique index prevents >1 active trip per bus |
| `driverId` | `String` | FK -> `User.id` (`Restrict`) | |
| `routeId` | `String` | FK -> `Route.id` (`Restrict`) | |
| `status` | `TripStatus` | Default `ON_ROUTE` | Spec trip states |
| `previousActiveStatus` | `TripStatus?` | Nullable | Restored when fresh GPS resumes after `LOCATION_UNAVAILABLE` |
| `direction` | `TripDirection` | Default `PICKUP` | |
| `boardedCount` | `Int` | Default `0` | |
| `latestLatitude` | `Float?` | Nullable | Denormalized latest position for O(1) snapshot reads |
| `latestLongitude` | `Float?` | Nullable | |
| `latestAccuracyM` | `Float?` | Nullable | |
| `lastLocationAt` | `DateTime?` | Nullable | Checked by stale-location job |
| `currentStopIndex` | `Int` | Default `0` | 0-based index into ordered route stops (`prevIdx`) |
| `nextStopIndex` | `Int?` | Nullable | `nextIdx` |
| `distToNextM` | `Float?` | Nullable | Metres to next stop |
| `etaMin` | `Int?` | Nullable | Whole minutes to next stop |
| `estimatedSpeedMps` | `Float?` | Nullable | Smoothed movement speed (m/s) |
| `startedAt` | `DateTime` | Default `now()` | |
| `endedAt` | `DateTime?` | Nullable | |
| `createdAt` | `DateTime` | Default `now()` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `LocationPing`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `tripId` | `String` | FK -> `Trip.id` (`Cascade`) | |
| `latitude` | `Float` | Not null | |
| `longitude` | `Float` | Not null | |
| `accuracyM` | `Float` | Not null | Validated `<= LOCATION_MAX_ACCURACY_M` |
| `recordedAt` | `DateTime` | Default `now()` | Indexed `(tripId, recordedAt)` & `(recordedAt)` for retention pruning |

### `PickupRequest`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `studentId` | `String` | FK -> `User.id` (`Cascade`) | |
| `tripId` | `String` | FK -> `Trip.id` (`Cascade`) | |
| `stopId` | `String` | FK -> `Stop.id` (`Restrict`) | |
| `status` | `PickupRequestStatus` | Default `PENDING` | Spec request states |
| `createdAt` | `DateTime` | Default `now()` | |
| `expiresAt` | `DateTime` | Indexed | `createdAt + REQUEST_EXPIRY_MINUTES` |
| `monitoringAt` | `DateTime?` | Nullable | Set at `AI_MONITOR_DISTANCE_M` |
| `preparedAt` | `DateTime?` | Nullable | Set at `AI_PREPARE_DISTANCE_M` |
| `announcedAt` | `DateTime?` | Nullable | Set at `AI_TRIGGER_DISTANCE_M` |
| `respondedAt` | `DateTime?` | Nullable | Set on `ACKNOWLEDGED` / `ACCEPTED` / `REJECTED` |
| `completedAt` | `DateTime?` | Nullable | Set on `COMPLETED` |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `VoiceAnnouncement`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `tripId` | `String` | FK -> `Trip.id` (`Cascade`) | |
| `pickupRequestId` | `String` | FK -> `PickupRequest.id` (`Cascade`) | `@@unique([pickupRequestId, language])` prevents duplicates |
| `language` | `VoiceLanguage` | Not null | `ENGLISH` or `TAMIL` |
| `announcementText` | `String` | Not null | Rendered message |
| `triggerDistanceM` | `Float` | Not null | Actual distance when triggered |
| `status` | `VoiceAnnouncementStatus` | Default `QUEUED` | |
| `createdAt` | `DateTime` | Default `now()` | |

### `Notification`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `String` | PK | |
| `userId` | `String` | FK -> `User.id` (`Cascade`) | Intended recipient |
| `title` | `String` | Not null | |
| `message` | `String` | Not null | |
| `type` | `NotificationType` | Not null | |
| `isRead` | `Boolean` | Default `false` | |
| `createdAt` | `DateTime` | Default `now()` | Indexed `(userId, isRead, createdAt)` |

---

## 4. Entity Relationship Summary

```
User (1) ──< (0..1) StudentAssignment >── (1) Bus / Route / Stop
User (1) ──< (0..1) DriverProfile
User (1) ──< (0..1) Bus [assignedDriver]
Route (1) ──< (*) Stop [ordered by sequence]
Route (1) ──< (*) Bus
Bus / Driver / Route ──< (*) Trip [max 1 non-COMPLETED per Bus]
Trip (1) ──< (*) LocationPing [retained 7 days]
Trip (1) ──< (*) PickupRequest >── (1) Student & Stop
PickupRequest (1) ──< (*) VoiceAnnouncement [deduped per language]
User (1) ──< (*) Notification
User (1) ──< (*) PasswordResetToken
```
