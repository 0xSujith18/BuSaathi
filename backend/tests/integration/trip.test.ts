import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { resetEnvCacheForTests } from "../../src/config/env";
import { busesService } from "../../src/modules/buses/buses.service";
import { routesService } from "../../src/modules/routes/routes.service";
import { studentsService } from "../../src/modules/students/students.service";
import { signAccessToken } from "../../src/shared/utils/jwt";
import { hashPassword } from "../../src/shared/utils/password";
import { mockStore } from "../fixtures/mockPrisma";

describe("Trip Management & Live GPS API (Phase 6)", () => {
  let app: ReturnType<typeof createApp>;
  let driverToken: string;
  let otherDriverToken: string;
  let studentToken: string;
  let unassignedStudentToken: string;
  let adminToken: string;
  let busId: string;

  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
    process.env.CLIENT_ORIGIN = "http://localhost:5173";
    process.env.LOCATION_MAX_ACCURACY_M = "100";
    process.env.LOCATION_STALE_SECONDS = "30";
    resetEnvCacheForTests();
  });

  beforeEach(async () => {
    const pass = await hashPassword("Pass1234");
    const admin = mockStore.seedUser({
      name: "Admin",
      email: "admin@sece.ac.in",
      role: "ADMIN",
      passwordHash: pass,
    });
    const driver1 = mockStore.seedUser({
      name: "Selvam R",
      email: "selvam@sece.ac.in",
      role: "DRIVER",
      phone: "9876543211",
      passwordHash: pass,
    });
    const driver2 = mockStore.seedUser({
      name: "Other Driver",
      email: "otherdriver@sece.ac.in",
      role: "DRIVER",
      phone: "9876543212",
      passwordHash: pass,
    });
    const student1 = mockStore.seedUser({
      name: "Assigned Student",
      email: "s1@sece.ac.in",
      registerNumber: "22CS001",
      department: "CSE",
      year: 3,
      phone: "9876543213",
      role: "STUDENT",
      passwordHash: pass,
    });
    const student2 = mockStore.seedUser({
      name: "Unassigned Student",
      email: "s2@sece.ac.in",
      registerNumber: "22CS002",
      department: "CSE",
      year: 3,
      phone: "9876543214",
      role: "STUDENT",
      passwordHash: pass,
    });

    const route = await routesService.createRoute({
      name: "Kinathukadavu to College",
      isActive: true,
      stops: [
        { name: "Kinathukadavu", latitude: 10.8236, longitude: 77.0128 },
        { name: "Vadasithur", latitude: 10.847, longitude: 77.007 },
        { name: "Sri Eshwar College", latitude: 10.87, longitude: 77.004 },
      ],
    });

    const bus = await busesService.createBus({
      number: "SECE-02",
      plate: "TN 38 AB 1202",
      capacity: 45,
      assignedDriverId: driver1.id,
      assignedRouteId: route.id,
      isActive: true,
    });
    busId = bus.id;

    await studentsService.assignStudent(student1.id, {
      busId: bus.id,
      routeId: route.id,
      stopId: route.stops[2].id,
    });

    adminToken = signAccessToken({ sub: admin.id, role: "ADMIN", email: admin.email });
    driverToken = signAccessToken({ sub: driver1.id, role: "DRIVER", email: driver1.email });
    otherDriverToken = signAccessToken({ sub: driver2.id, role: "DRIVER", email: driver2.email });
    studentToken = signAccessToken({ sub: student1.id, role: "STUDENT", email: student1.email });
    unassignedStudentToken = signAccessToken({
      sub: student2.id,
      role: "STUDENT",
      email: student2.email,
    });

    app = createApp(["http://localhost:5173"]);
  });

  it("handles trip start, prevents duplicates, validates GPS accuracy and ownership", async () => {
    const assignRes = await request(app)
      .get("/api/driver/assignment")
      .set("Authorization", `Bearer ${driverToken}`);
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.bus.number).toBe("SECE-02");

    // Start trip
    const startRes = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ direction: "PICKUP" });
    expect(startRes.status).toBe(201);
    const tripId = startRes.body.trip.id;

    // Duplicate active trip prevented
    const dupStart = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ direction: "PICKUP" });
    expect(dupStart.status).toBe(409);

    // Reject poor GPS accuracy (> 100m)
    const badAcc = await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.83, longitude: 77.011, accuracy: 250 });
    expect(badAcc.status).toBe(400);

    // Reject other driver updating location
    const wrongDriver = await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${otherDriverToken}`)
      .send({ latitude: 10.83, longitude: 77.011, accuracy: 15 });
    expect(wrongDriver.status).toBe(403);

    // Valid GPS near Vadasithur (< 500m -> APPROACHING_STOP)
    const locRes = await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.845, longitude: 77.0075, accuracy: 12 });
    expect(locRes.status).toBe(200);
    expect(locRes.body.trip.status).toBe("APPROACHING_STOP");
    expect(locRes.body.trip.etaMin).toBeGreaterThanOrEqual(1);

    // Assigned student can track live bus; unassigned student sees assigned:false
    const studentTrack = await request(app)
      .get("/api/student/track")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(studentTrack.status).toBe(200);
    expect(studentTrack.body.assigned).toBe(true);
    expect(studentTrack.body.liveState.pos.lat).toBeCloseTo(10.845);
    expect(studentTrack.body.liveState.away).toBeGreaterThan(0);

    const unassignedTrack = await request(app)
      .get("/api/student/track")
      .set("Authorization", `Bearer ${unassignedStudentToken}`);
    expect(unassignedTrack.status).toBe(200);
    expect(unassignedTrack.body.assigned).toBe(false);
    expect(unassignedTrack.body.liveState).toBeNull();

    // Admin fleet tracking sees active vehicle
    const adminTrack = await request(app)
      .get("/api/admin/tracking?filter=active")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminTrack.status).toBe(200);
    expect(adminTrack.body.vehicles).toHaveLength(1);
    expect(adminTrack.body.vehicles[0].bus.id).toBe(busId);

    // Complete trip & block further GPS updates
    const completeRes = await request(app)
      .post(`/api/driver/trips/${tripId}/complete`)
      .set("Authorization", `Bearer ${driverToken}`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.trip.status).toBe("COMPLETED");

    const postCompleteGps = await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.87, longitude: 77.004, accuracy: 10 });
    expect(postCompleteGps.status).toBe(409);
  });

  it("reports LOCATION_UNAVAILABLE when active trip telemetry is stale", async () => {
    const startRes = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({});
    const tripId = startRes.body.trip.id;

    // Backdate ping by 45 seconds (> 30s LOCATION_STALE_SECONDS)
    const staleDate = new Date(Date.now() - 45_000).toISOString();
    await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.83, longitude: 77.01, accuracy: 12, timestamp: staleDate });

    const track = await request(app)
      .get("/api/student/track")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(track.status).toBe(200);
    expect(track.body.liveState.status).toBe("LOCATION_UNAVAILABLE");
  });

  it("restores DELAYED status after LOCATION_UNAVAILABLE and ignores out-of-order GPS pings", async () => {
    const startRes = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({});
    const tripId = startRes.body.trip.id;

    // Driver marks trip delayed, then trip is flagged LOCATION_UNAVAILABLE with previousActiveStatus
    await request(app)
      .post(`/api/driver/trips/${tripId}/stop`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ status: "DELAYED" });
    mockStore.trips[0].status = "LOCATION_UNAVAILABLE";
    mockStore.trips[0].previousActiveStatus = "DELAYED";

    const newerIso = new Date().toISOString();
    const resumeRes = await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.83, longitude: 77.01, accuracy: 12, timestamp: newerIso });
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.trip.status).toBe("DELAYED");

    // Older out-of-order GPS ping should not overwrite newer latestLatitude
    const olderIso = new Date(Date.now() - 20_000).toISOString();
    const oldPingRes = await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.824, longitude: 77.012, accuracy: 12, timestamp: olderIso });
    expect(oldPingRes.status).toBe(200);
    expect(oldPingRes.body.trip.latestLatitude).toBeCloseTo(10.83);
  });
});
