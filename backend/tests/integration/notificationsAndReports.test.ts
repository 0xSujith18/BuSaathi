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

describe("Notifications & Admin Reports API (Phases 9 & 10)", () => {
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let driverToken: string;
  let student1Token: string;
  let student2Token: string;
  let stop2Id: string;

  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
    process.env.CLIENT_ORIGIN = "http://localhost:5173";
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
    const driver = mockStore.seedUser({
      name: "Driver",
      email: "driver@sece.ac.in",
      role: "DRIVER",
      phone: "9876543210",
      passwordHash: pass,
    });
    const s1 = mockStore.seedUser({
      name: "Student 1",
      email: "s1@sece.ac.in",
      registerNumber: "22CS001",
      department: "CSE",
      year: 3,
      phone: "9876543211",
      role: "STUDENT",
      passwordHash: pass,
    });
    const s2 = mockStore.seedUser({
      name: "Student 2",
      email: "s2@sece.ac.in",
      registerNumber: "22IT002",
      department: "IT",
      year: 2,
      phone: "9876543212",
      role: "STUDENT",
      passwordHash: pass,
    });

    const route = await routesService.createRoute({
      name: "Kinathukadavu Route",
      isActive: true,
      stops: [
        { name: "Start", latitude: 10.8, longitude: 77.0 },
        { name: "Eshwar Nagar", latitude: 10.85, longitude: 77.0 },
      ],
    });
    stop2Id = route.stops[1].id;
    const bus = await busesService.createBus({
      number: "SECE-02",
      plate: "TN 38 AB 1202",
      capacity: 45,
      assignedDriverId: driver.id,
      assignedRouteId: route.id,
      isActive: true,
    });
    await studentsService.assignStudent(s1.id, {
      busId: bus.id,
      routeId: route.id,
      stopId: stop2Id,
    });

    adminToken = signAccessToken({ sub: admin.id, role: "ADMIN", email: admin.email });
    driverToken = signAccessToken({ sub: driver.id, role: "DRIVER", email: driver.email });
    student1Token = signAccessToken({ sub: s1.id, role: "STUDENT", email: s1.email });
    student2Token = signAccessToken({ sub: s2.id, role: "STUDENT", email: s2.email });

    app = createApp(["http://localhost:5173"]);
  });

  it("creates, scopes, and reads student notifications from trip & pickup events", async () => {
    const start = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({});
    const tripId = start.body.trip.id;

    // Assigned student 1 receives TRIP_STARTED; unassigned student 2 does not
    const s1Notifs = await request(app)
      .get("/api/student/notifications")
      .set("Authorization", `Bearer ${student1Token}`);
    expect(s1Notifs.status).toBe(200);
    expect(s1Notifs.body.notifications).toHaveLength(1);
    expect(s1Notifs.body.unreadCount).toBe(1);

    const s2Notifs = await request(app)
      .get("/api/student/notifications")
      .set("Authorization", `Bearer ${student2Token}`);
    expect(s2Notifs.body.notifications).toHaveLength(0);

    // Student 2 cannot mark Student 1's notification read
    const notifId = s1Notifs.body.notifications[0].id;
    const forbiddenRead = await request(app)
      .patch(`/api/student/notifications/${notifId}/read`)
      .set("Authorization", `Bearer ${student2Token}`);
    expect(forbiddenRead.status).toBe(403);

    // Driver moves close to Eshwar Nagar (BUS_ARRIVED) & accepts pickup request
    await request(app)
      .post("/api/student/pickup-requests")
      .set("Authorization", `Bearer ${student1Token}`)
      .send({ stopId: stop2Id });
    await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.85, longitude: 77.0, accuracy: 8 });

    const unreadRes = await request(app)
      .get("/api/student/notifications/unread-count")
      .set("Authorization", `Bearer ${student1Token}`);
    expect(unreadRes.body.unreadCount).toBeGreaterThanOrEqual(2);

    const readAll = await request(app)
      .patch("/api/student/notifications/read-all")
      .set("Authorization", `Bearer ${student1Token}`);
    expect(readAll.status).toBe(200);

    const afterReadAll = await request(app)
      .get("/api/student/notifications/unread-count")
      .set("Authorization", `Bearer ${student1Token}`);
    expect(afterReadAll.body.unreadCount).toBe(0);
  });

  it("computes real admin dashboard metrics and Recharts-ready reports", async () => {
    const start = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({});
    await request(app)
      .post(`/api/driver/trips/${start.body.trip.id}/complete`)
      .set("Authorization", `Bearer ${driverToken}`);

    const dash = await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body).toMatchObject({
      totalStudents: 2,
      totalDrivers: 1,
      totalBuses: 1,
      totalRoutes: 1,
      activeTrips: 0,
      completedTrips: 1,
    });

    const [overview, trips, buses, students] = await Promise.all([
      request(app).get("/api/admin/reports/overview").set("Authorization", `Bearer ${adminToken}`),
      request(app).get("/api/admin/reports/trips").set("Authorization", `Bearer ${adminToken}`),
      request(app).get("/api/admin/reports/buses").set("Authorization", `Bearer ${adminToken}`),
      request(app).get("/api/admin/reports/students").set("Authorization", `Bearer ${adminToken}`),
    ]);

    expect(overview.status).toBe(200);
    expect(overview.body.summary.completionRatePct).toBe(100);
    expect(trips.body.totals.completed).toBe(1);
    expect(buses.body.buses[0].busNumber).toBe("SECE-02");
    expect(students.body).toMatchObject({ total: 2, assigned: 1, unassigned: 1 });

    // Same-day YYYY-MM-DD range includes trips on that day; invalid date returns 400
    const today = new Date().toISOString().slice(0, 10);
    const sameDayOverview = await request(app)
      .get(`/api/admin/reports/overview?from=${today}&to=${today}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(sameDayOverview.status).toBe(200);
    expect(sameDayOverview.body.summary.totalTrips).toBe(1);

    const invalidDate = await request(app)
      .get("/api/admin/trips?from=not-a-date")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidDate.status).toBe(400);
  });
});
