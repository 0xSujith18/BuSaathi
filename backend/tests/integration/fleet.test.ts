import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { resetEnvCacheForTests } from "../../src/config/env";
import { signAccessToken } from "../../src/shared/utils/jwt";
import { hashPassword } from "../../src/shared/utils/password";
import { mockStore } from "../fixtures/mockPrisma";

describe("Fleet & User Management API (Phase 5)", () => {
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let studentToken: string;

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
      name: "Admin User",
      email: "admin@sece.ac.in",
      role: "ADMIN",
      passwordHash: pass,
    });
    const student = mockStore.seedUser({
      name: "Existing Student",
      email: "student1@sece.ac.in",
      registerNumber: "22CS001",
      department: "CSE",
      year: 3,
      phone: "9876543210",
      role: "STUDENT",
      passwordHash: pass,
    });

    adminToken = signAccessToken({ sub: admin.id, role: "ADMIN", email: admin.email });
    studentToken = signAccessToken({ sub: student.id, role: "STUDENT", email: student.email });

    app = createApp(["http://localhost:5173"]);
  });

  it("blocks non-admin access to admin fleet endpoints", async () => {
    const res = await request(app)
      .get("/api/admin/students")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(res.status).toBe(403);

    const routesRes = await request(app)
      .get("/api/routes")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(routesRes.status).toBe(200);
  });

  it("manages routes and deterministic ordered stops", async () => {
    const createRoute = await request(app)
      .post("/api/admin/routes")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Kinathukadavu to College",
        stops: [
          { name: "Kinathukadavu Stand", latitude: 10.8236, longitude: 77.0128 },
          { name: "Sri Eshwar College", latitude: 10.87, longitude: 77.004 },
        ],
      });
    expect(createRoute.status).toBe(201);
    const routeId = createRoute.body.route.id;

    // Insert middle stop at sequence 2
    const insertStop = await request(app)
      .post(`/api/admin/routes/${routeId}/stops`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Vadasithur", latitude: 10.847, longitude: 77.007, sequence: 2 });
    expect(insertStop.status).toBe(201);
    expect(insertStop.body.stop.sequence).toBe(2);

    const routeRes = await request(app)
      .get(`/api/routes/${routeId}`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(routeRes.status).toBe(200);
    expect(routeRes.body.route.stops.map((s: { name: string }) => s.name)).toEqual([
      "Kinathukadavu Stand",
      "Vadasithur",
      "Sri Eshwar College",
    ]);

    // Reorder stop 3 -> 1
    const thirdId = routeRes.body.route.stops[2].id;
    const reorderRes = await request(app)
      .patch(`/api/admin/stops/${thirdId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ sequence: 1 });
    expect(reorderRes.status).toBe(200);
    expect(reorderRes.body.stop.sequence).toBe(1);
  });

  it("creates drivers & buses, assigns students, and prevents unsafe deletion", async () => {
    // 1. Create route
    const routeRes = await request(app)
      .post("/api/admin/routes")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Pollachi Route",
        stops: [
          { name: "Pollachi Stand", latitude: 10.6609, longitude: 77.0048 },
          { name: "College Gate", latitude: 10.87, longitude: 77.004 },
        ],
      });
    const route = routeRes.body.route;

    // 2. Create driver
    const driverRes = await request(app)
      .post("/api/admin/drivers")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Selvam R",
        email: "selvam@sece.ac.in",
        phone: "9876543220",
        password: "DriverPass1",
        employeeId: "DRV-101",
        preferredLanguage: "TAMIL",
      });
    expect(driverRes.status).toBe(201);
    const driverId = driverRes.body.driver.id;

    // 3. Create bus assigned to driver & route
    const busRes = await request(app)
      .post("/api/admin/buses")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        number: "sece-02",
        plate: "tn 38 ab 1202",
        capacity: 45,
        assignedDriverId: driverId,
        assignedRouteId: route.id,
      });
    expect(busRes.status).toBe(201);
    expect(busRes.body.bus.number).toBe("SECE-02");
    const busId = busRes.body.bus.id;

    // 4. Reject assigning same driver to another bus
    const dupDriverBus = await request(app)
      .post("/api/admin/buses")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        number: "SECE-09",
        plate: "TN 38 AB 1209",
        capacity: 40,
        assignedDriverId: driverId,
      });
    expect(dupDriverBus.status).toBe(409);

    // 5. Assign student to bus + route + stop
    const studentsList = await request(app)
      .get("/api/admin/students?assigned=false")
      .set("Authorization", `Bearer ${adminToken}`);
    const studentId = studentsList.body.items[0].id;

    const assignRes = await request(app)
      .patch(`/api/admin/students/${studentId}/assignment`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        busId,
        routeId: route.id,
        stopId: route.stops[0].id,
      });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.assignment.bus.number).toBe("SECE-02");

    // 6. Prevent deleting referenced bus, route, stop, or driver
    const delStop = await request(app)
      .delete(`/api/admin/stops/${route.stops[0].id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delStop.status).toBe(409);

    const delBus = await request(app)
      .delete(`/api/admin/buses/${busId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delBus.status).toBe(409);

    const delDriver = await request(app)
      .delete(`/api/admin/drivers/${driverId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delDriver.status).toBe(409);
  });
});
