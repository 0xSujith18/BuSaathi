import http from "node:http";
import type { AddressInfo } from "node:net";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import request from "supertest";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { resetEnvCacheForTests } from "../../src/config/env";
import { busesService } from "../../src/modules/buses/buses.service";
import { routesService } from "../../src/modules/routes/routes.service";
import { studentsService } from "../../src/modules/students/students.service";
import { signAccessToken } from "../../src/shared/utils/jwt";
import { hashPassword } from "../../src/shared/utils/password";
import { createSocketServer, type SocketServerHandle } from "../../src/sockets";
import { mockStore } from "../fixtures/mockPrisma";

describe("AI Voice Announcements End-to-End (Phase 8)", () => {
  let server: http.Server;
  let socketHandle: SocketServerHandle;
  let app: ReturnType<typeof createApp>;
  let driverToken: string;
  let studentToken: string;
  let stop2Id: string;
  let port: number;
  const clients: ClientSocket[] = [];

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
      phone: "9876543210",
      preferredLanguage: "TAMIL",
      passwordHash: pass,
    });
    const student = mockStore.seedUser({
      name: "Student",
      email: "s@sece.ac.in",
      role: "STUDENT",
      registerNumber: "22CS001",
      department: "CSE",
      year: 3,
      phone: "9876543211",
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
    await studentsService.assignStudent(student.id, {
      busId: bus.id,
      routeId: route.id,
      stopId: route.stops[0].id,
    });

    driverToken = signAccessToken({ sub: driver.id, role: "DRIVER", email: driver.email });
    studentToken = signAccessToken({ sub: student.id, role: "STUDENT", email: student.email });

    app = createApp(["http://localhost:5173"]);
    server = http.createServer(app);
    socketHandle = createSocketServer(server, ["http://localhost:5173"]);

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    port = (server.address() as AddressInfo).port;
  });

  afterEach(async () => {
    for (const c of clients.splice(0)) c.disconnect();
    await socketHandle.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("generates Tamil voice announcement when approaching stop and marks delivered", async () => {
    const start = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({});
    const tripId = start.body.trip.id;

    await request(app)
      .post("/api/student/pickup-requests")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ stopId: stop2Id });

    const driverSocket = ioClient(`http://127.0.0.1:${port}`, {
      transports: ["websocket"],
      auth: { token: driverToken },
      reconnection: false,
    });
    clients.push(driverSocket);
    await new Promise<void>((resolve) => driverSocket.once("connect", () => resolve()));

    const announcedPromise = new Promise<{
      announcement: { id: string; language: string; announcementText: string };
    }>((resolve) => {
      driverSocket.once("pickup:request:announced", (payload) => resolve(payload));
    });

    // Move inside 500m trigger radius
    await request(app)
      .post(`/api/driver/trips/${tripId}/location`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ latitude: 10.848, longitude: 77.0, accuracy: 12 });

    const eventPayload = await announcedPromise;
    expect(eventPayload.announcement.language).toBe("TAMIL");
    expect(eventPayload.announcement.announcementText).toContain("Eshwar Nagar");

    const listRes = await request(app)
      .get("/api/driver/voice-announcements")
      .set("Authorization", `Bearer ${driverToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.announcements).toHaveLength(1);

    const markRes = await request(app)
      .patch(`/api/driver/voice-announcements/${eventPayload.announcement.id}/status`)
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ status: "DELIVERED" });
    expect(markRes.status).toBe(200);
    expect(markRes.body.announcement.status).toBe("DELIVERED");
  });
});
