import { beforeAll, describe, expect, it } from "vitest";
import { resetEnvCacheForTests } from "../../src/config/env";
import {
  runLocationTelemetryRetentionCleanup,
  runPickupRequestExpiry,
  runStaleLocationCheck,
} from "../../src/jobs/maintenance.jobs";
import { busesService } from "../../src/modules/buses/buses.service";
import { routesService } from "../../src/modules/routes/routes.service";
import { tripsService } from "../../src/modules/trips/trips.service";
import { hashPassword } from "../../src/shared/utils/password";
import { mockPrisma, mockStore } from "../fixtures/mockPrisma";

describe("Background Maintenance Jobs", () => {
  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
    process.env.LOCATION_STALE_SECONDS = "30";
    process.env.LOCATION_RETENTION_DAYS = "7";
    resetEnvCacheForTests();
  });

  it("marks stale active trips LOCATION_UNAVAILABLE without overwriting COMPLETED trips", async () => {
    const pass = await hashPassword("Pass1234");
    const driver = mockStore.seedUser({
      name: "D",
      email: "d@sece.ac.in",
      role: "DRIVER",
      phone: "9876543210",
      passwordHash: pass,
    });
    const route = await routesService.createRoute({
      name: "R",
      isActive: true,
      stops: [{ name: "S1", latitude: 10.8, longitude: 77 }],
    });
    const bus = await busesService.createBus({
      number: "SECE-01",
      plate: "TN 38 AB 1201",
      capacity: 45,
      assignedDriverId: driver.id,
      assignedRouteId: route.id,
      isActive: true,
    });
    const activeTrip = await tripsService.startTrip(driver.id, "PICKUP");
    mockStore.trips[0].lastLocationAt = new Date(Date.now() - 60_000);

    const markedCount = await runStaleLocationCheck();
    expect(markedCount).toBe(1);
    expect((await tripsService.findTripById(activeTrip.id))?.status).toBe("LOCATION_UNAVAILABLE");

    // Completed trip remains completed
    await tripsService.completeTrip(driver.id, activeTrip.id);
    const secondRun = await runStaleLocationCheck();
    expect(secondRun).toBe(0);
    expect((await tripsService.findTripById(activeTrip.id))?.status).toBe("COMPLETED");
    expect(bus.id).toBeTruthy();
  });

  it("expires overdue pickup requests and prunes location pings older than 7 days", async () => {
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
      name: "R",
      isActive: true,
      stops: [{ name: "S1", latitude: 10.8, longitude: 77 }],
    });
    const bus = await busesService.createBus({
      number: "SECE-01",
      plate: "TN 38 AB 1201",
      capacity: 45,
      assignedDriverId: driver.id,
      assignedRouteId: route.id,
      isActive: true,
    });
    const trip = await tripsService.startTrip(driver.id, "PICKUP");

    await mockPrisma.pickupRequest.create({
      data: {
        studentId: student.id,
        tripId: trip.id,
        stopId: route.stops[0].id,
        expiresAt: new Date(Date.now() - 5_000),
      },
    });

    const expiredCount = await runPickupRequestExpiry();
    expect(expiredCount).toBe(1);
    expect(mockStore.pickupRequests[0].status).toBe("EXPIRED");

    // Seed old and fresh pings
    mockStore.locationPings.push(
      {
        id: "old",
        tripId: trip.id,
        latitude: 10.8,
        longitude: 77,
        accuracyM: 10,
        recordedAt: new Date(Date.now() - 9 * 86_400_000),
      },
      {
        id: "fresh",
        tripId: trip.id,
        latitude: 10.81,
        longitude: 77,
        accuracyM: 10,
        recordedAt: new Date(),
      },
    );
    const deleted = await runLocationTelemetryRetentionCleanup();
    expect(deleted).toBe(1);
    expect(mockStore.locationPings.map((p) => p.id)).toEqual(["fresh"]);
    expect(bus.id).toBeTruthy();
  });
});
