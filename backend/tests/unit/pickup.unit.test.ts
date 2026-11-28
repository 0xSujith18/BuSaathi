import { beforeAll, describe, expect, it } from "vitest";
import { resetEnvCacheForTests } from "../../src/config/env";
import { busesService } from "../../src/modules/buses/buses.service";
import { geofenceService } from "../../src/modules/pickup-requests/geofence.service";
import {
  assertValidPickupTransition,
  canTransitionPickupStatus,
} from "../../src/modules/pickup-requests/pickup-requests.state-machine";
import { routesService } from "../../src/modules/routes/routes.service";
import { tripsService } from "../../src/modules/trips/trips.service";
import { ConflictError } from "../../src/shared/utils/errors";
import { appEvents } from "../../src/shared/utils/events";
import { hashPassword } from "../../src/shared/utils/password";
import { mockPrisma, mockStore } from "../fixtures/mockPrisma";

describe("Pickup Request State Machine & Geofence Engine", () => {
  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
    process.env.AI_MONITOR_DISTANCE_M = "2000";
    process.env.AI_PREPARE_DISTANCE_M = "1000";
    process.env.AI_TRIGGER_DISTANCE_M = "500";
    resetEnvCacheForTests();
  });

  it("enforces allowed and forbidden pickup request status transitions", () => {
    expect(canTransitionPickupStatus("PENDING", "MONITORING")).toBe(true);
    expect(canTransitionPickupStatus("ANNOUNCED", "ACCEPTED")).toBe(true);
    expect(canTransitionPickupStatus("ACCEPTED", "COMPLETED")).toBe(true);
    expect(canTransitionPickupStatus("REJECTED", "ACCEPTED")).toBe(false);
    expect(canTransitionPickupStatus("EXPIRED", "CANCELLED")).toBe(false);
    expect(() => assertValidPickupTransition("COMPLETED", "REJECTED")).toThrow(ConflictError);
  });

  it("transitions through MONITORING (2000m -> 1000m) and ANNOUNCED (500m) once without repeats", async () => {
    const pass = await hashPassword("Pass1234");
    const driver = mockStore.seedUser({
      name: "D",
      email: "d@sece.ac.in",
      role: "DRIVER",
      phone: "9876543210",
      passwordHash: pass,
    });
    const student = mockStore.seedUser({
      name: "S",
      email: "s@sece.ac.in",
      role: "STUDENT",
      registerNumber: "22CS001",
      department: "CSE",
      year: 3,
      phone: "9876543211",
      passwordHash: pass,
    });
    const route = await routesService.createRoute({
      name: "Test Route",
      isActive: true,
      stops: [
        { name: "Start", latitude: 10.8, longitude: 77.0 },
        { name: "Pickup Stop", latitude: 10.85, longitude: 77.0 }, // ~5.56 km north
      ],
    });
    await busesService.createBus({
      number: "SECE-01",
      plate: "TN 38 AB 1201",
      capacity: 45,
      assignedDriverId: driver.id,
      assignedRouteId: route.id,
      isActive: true,
    });
    const trip = await tripsService.startTrip(driver.id, "PICKUP");
    const req = await mockPrisma.pickupRequest.create({
      data: {
        studentId: student.id,
        tripId: trip.id,
        stopId: route.stops[1].id,
        expiresAt: new Date(Date.now() + 60 * 60_000),
      },
    });

    const triggerCalls: number[] = [];
    const onAnnouncement = (payload: { announcement: unknown }) => {
      const a = payload.announcement as { triggerDistanceM: number };
      triggerCalls.push(a.triggerDistanceM);
    };
    appEvents.on("announcement:created", onAnnouncement);

    try {
      // ~1668 m away (< 2000m monitor)
      await mockPrisma.trip.update({
        where: { id: trip.id },
        data: {
          latestLatitude: 10.835,
          latestLongitude: 77.0,
          latestAccuracyM: 10,
          lastLocationAt: new Date(),
          status: "ON_ROUTE",
          currentStopIndex: 0,
          nextStopIndex: 1,
          distToNextM: 1668,
          etaMin: 3,
          estimatedSpeedMps: 10,
        },
      });
      await geofenceService.evaluateTripLocation((await tripsService.findTripById(trip.id))!);
      let latest = await mockPrisma.pickupRequest.findUnique({ where: { id: req.id } });
      expect(latest?.status).toBe("MONITORING");
      expect(latest?.monitoringAt).not.toBeNull();
      expect(latest?.preparedAt).toBeNull();

      // ~834 m away (< 1000m prepare)
      await mockPrisma.trip.update({
        where: { id: trip.id },
        data: {
          latestLatitude: 10.8425,
          latestLongitude: 77.0,
          distToNextM: 834,
          etaMin: 2,
        },
      });
      await geofenceService.evaluateTripLocation((await tripsService.findTripById(trip.id))!);
      latest = await mockPrisma.pickupRequest.findUnique({ where: { id: req.id } });
      expect(latest?.status).toBe("MONITORING");
      expect(latest?.preparedAt).not.toBeNull();
      expect(triggerCalls).toHaveLength(0);

      // ~333 m away (< 500m trigger)
      await mockPrisma.trip.update({
        where: { id: trip.id },
        data: {
          latestLatitude: 10.847,
          latestLongitude: 77.0,
          status: "APPROACHING_STOP",
          distToNextM: 333,
          etaMin: 1,
        },
      });
      await geofenceService.evaluateTripLocation((await tripsService.findTripById(trip.id))!);
      // Second duplicate GPS ping inside 500m must NOT re-trigger
      await geofenceService.evaluateTripLocation((await tripsService.findTripById(trip.id))!);

      latest = await mockPrisma.pickupRequest.findUnique({ where: { id: req.id } });
      expect(latest?.status).toBe("ANNOUNCED");
      expect(latest?.announcedAt).not.toBeNull();
      expect(triggerCalls).toHaveLength(1);
    } finally {
      appEvents.off("announcement:created", onAnnouncement);
    }
  });
});
