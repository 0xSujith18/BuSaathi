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

describe("Missed-Bus Pickup Request API (Phase 7)", () => {
  let app: ReturnType<typeof createApp>;
  let driverToken: string;
  let otherDriverToken: string;
  let studentToken: string;
  let stop2Id: string;
  let foreignStopId: string;

  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
    process.env.CLIENT_ORIGIN = "http://localhost:5173";
    resetEnvCacheForTests();
  });

  beforeEach(async () => {
    const pass = await hashPassword("Pass1234");
    const driver = mockStore.seedUser({
      name: "Selvam R",
      email: "d@sece.ac.in",
      role: "DRIVER",
      phone: "9876543211",
      passwordHash: pass,
    });
    const otherDriver = mockStore.seedUser({
      name: "Other D",
      email: "d2@sece.ac.in",
      role: "DRIVER",
      phone: "9876543212",
      passwordHash: pass,
    });
    const student = mockStore.seedUser({
      name: "Arun",
      email: "s@sece.ac.in",
      registerNumber: "22CS001",
      department: "CSE",
      year: 3,
      phone: "9876543213",
      role: "STUDENT",
      passwordHash: pass,
    });

    const route = await routesService.createRoute({
      name: "Kinathukadavu Route",
      isActive: true,
      stops: [
        { name: "Start", latitude: 10.8, longitude: 77.0 },
        { name: "Eshwar Nagar", latitude: 10.85, longitude: 77.0 },
        { name: "College", latitude: 10.87, longitude: 77.0 },
      ],
    });
    stop2Id = route.stops[1].id;

    const foreignRoute = await routesService.createRoute({
      name: "Other Route",
      isActive: true,
      stops: [{ name: "Foreign Stop", latitude: 11.0, longitude: 76.9 }],
    });
    foreignStopId = foreignRoute.stops[0].id;

    const bus = await busesService.createBus({
      number: "SECE-02",
      plate: "TN 38 AB 1202",
      capacity: 45,
      assignedDriverId: driver.id,
      assignedRouteId: route.id,
      isActive: true,
    });
    await studentsService.assignStudent(student.id, {
      busId: bus.id,
      routeId: route.id,
      stopId: route.stops[0].id,
    });

    driverToken = signAccessToken({ sub: driver.id, role: "DRIVER", email: driver.email });
    otherDriverToken = signAccessToken({
      sub: otherDriver.id,
      role: "DRIVER",
      email: otherDriver.email,
    });
    studentToken = signAccessToken({ sub: student.id, role: "STUDENT", email: student.email });

    app = createApp(["http://localhost:5173"]);
  });

  it("creates pickup request, rejects foreign stop & duplicates, triggers geofence, and supports driver accept/complete", async () => {
    // Reject when no active trip
    const noTrip = await request(app)
      .post("/api/student/pickup-requests")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ stopId: stop2Id });
    expect(noTrip.status).toBe(400);

    // Start trip
    const start = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({});
    const tripId = start.body.trip.id;

    // Reject foreign route stop
    const badStop = await request(app)
      .post("/api/student/pickup-requests")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ stopId: foreignStopId });
    expect(badStop.status).toBe(400);

    // Valid creation -> PENDING
    const created = await request(app)
      .post("/api/student/pickup-requests")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ stopId: stop2Id });
    expect(created.status).toBe(201);
    expect(created.body.request.status).toBe("PENDING");
    const reqId = created.body.request.id;

    // Duplicate active request rejected
    const dup = await request(app)
      .post("/api/student/pickup-requests")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ stopId: stop2Id });
    expect(dup.status).toBe(409);

    // Driver moves within 500m of Eshwar Nagar (10.85, 77.00) -> ANNOUNCED
    await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.848, longitude: 77.0, accuracy: 10 });

    const studentCheck = await request(app)
      .get(`/api/student/pickup-requests/${reqId}`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(studentCheck.status).toBe(200);
    expect(studentCheck.body.request.status).toBe("ANNOUNCED");

    // Unauthorized driver cannot accept
    const unauthAccept = await request(app)
      .patch(`/api/driver/pickup-requests/${reqId}/accept`)
      .set("Authorization", `Bearer ${otherDriverToken}`);
    expect(unauthAccept.status).toBe(403);

    // Assigned driver acknowledges -> accepts -> completes
    const ackRes = await request(app)
      .patch(`/api/driver/pickup-requests/${reqId}/acknowledge`)
      .set("Authorization", `Bearer ${driverToken}`);
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.request.status).toBe("ACKNOWLEDGED");

    const accRes = await request(app)
      .patch(`/api/driver/pickup-requests/${reqId}/accept`)
      .set("Authorization", `Bearer ${driverToken}`);
    expect(accRes.status).toBe(200);
    expect(accRes.body.request.status).toBe("ACCEPTED");

    const compRes = await request(app)
      .patch(`/api/driver/pickup-requests/${reqId}/complete`)
      .set("Authorization", `Bearer ${driverToken}`);
    expect(compRes.status).toBe(200);
    expect(compRes.body.request.status).toBe("COMPLETED");
  });

  it("allows student cancellation and expires overdue requests", async () => {
    await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({});

    const created = await request(app)
      .post("/api/student/pickup-requests")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ stopId: stop2Id });
    const reqId = created.body.request.id;

    const cancelRes = await request(app)
      .patch(`/api/student/pickup-requests/${reqId}/cancel`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.request.status).toBe("CANCELLED");

    // Create another and backdate expiresAt
    const second = await request(app)
      .post("/api/student/pickup-requests")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ stopId: stop2Id });
    const stored = mockStore.pickupRequests.find((r) => r.id === second.body.request.id)!;
    stored.expiresAt = new Date(Date.now() - 10_000);

    const expiredDriverAttempt = await request(app)
      .patch(`/api/driver/pickup-requests/${stored.id}/accept`)
      .set("Authorization", `Bearer ${driverToken}`);
    expect(expiredDriverAttempt.status).toBe(409);
    expect(stored.status).toBe("EXPIRED");
  });
});
