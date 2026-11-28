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

function waitForConnect(socket: ClientSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", (err) => reject(err));
  });
}

describe("Socket.IO Real-Time Communication", () => {
  let server: http.Server;
  let socketHandle: SocketServerHandle;
  let port: number;
  let app: ReturnType<typeof createApp>;
  let driverAToken: string;
  let studentAToken: string;
  let studentBToken: string;
  let adminToken: string;
  const openClients: ClientSocket[] = [];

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
      email: "a@sece.ac.in",
      role: "ADMIN",
      passwordHash: pass,
    });
    const driverA = mockStore.seedUser({
      name: "Driver A",
      email: "da@sece.ac.in",
      role: "DRIVER",
      phone: "9876543211",
      passwordHash: pass,
    });
    const driverB = mockStore.seedUser({
      name: "Driver B",
      email: "db@sece.ac.in",
      role: "DRIVER",
      phone: "9876543212",
      passwordHash: pass,
    });
    const studentA = mockStore.seedUser({
      name: "Student A",
      email: "sa@sece.ac.in",
      registerNumber: "22CS001",
      department: "CSE",
      year: 3,
      phone: "9876543213",
      role: "STUDENT",
      passwordHash: pass,
    });
    const studentB = mockStore.seedUser({
      name: "Student B",
      email: "sb@sece.ac.in",
      registerNumber: "22CS002",
      department: "CSE",
      year: 3,
      phone: "9876543214",
      role: "STUDENT",
      passwordHash: pass,
    });

    const route = await routesService.createRoute({
      name: "Kinathukadavu Route",
      isActive: true,
      stops: [
        { name: "Stop 1", latitude: 10.82, longitude: 77.01 },
        { name: "Stop 2", latitude: 10.87, longitude: 77.004 },
      ],
    });
    const busA = await busesService.createBus({
      number: "SECE-01",
      plate: "TN 38 AB 1201",
      capacity: 45,
      assignedDriverId: driverA.id,
      assignedRouteId: route.id,
      isActive: true,
    });
    const busB = await busesService.createBus({
      number: "SECE-02",
      plate: "TN 38 AB 1202",
      capacity: 45,
      assignedDriverId: driverB.id,
      assignedRouteId: route.id,
      isActive: true,
    });

    await studentsService.assignStudent(studentA.id, {
      busId: busA.id,
      routeId: route.id,
      stopId: route.stops[1].id,
    });
    await studentsService.assignStudent(studentB.id, {
      busId: busB.id,
      routeId: route.id,
      stopId: route.stops[1].id,
    });

    adminToken = signAccessToken({ sub: admin.id, role: "ADMIN", email: admin.email });
    driverAToken = signAccessToken({ sub: driverA.id, role: "DRIVER", email: driverA.email });
    studentAToken = signAccessToken({ sub: studentA.id, role: "STUDENT", email: studentA.email });
    studentBToken = signAccessToken({ sub: studentB.id, role: "STUDENT", email: studentB.email });

    app = createApp(["http://localhost:5173"]);
    server = http.createServer(app);
    socketHandle = createSocketServer(server, ["http://localhost:5173"]);

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    port = (server.address() as AddressInfo).port;
  });

  afterEach(async () => {
    for (const c of openClients.splice(0)) {
      c.disconnect();
    }
    await socketHandle.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const connect = async (token?: string) => {
    const client = ioClient(`http://127.0.0.1:${port}`, {
      transports: ["websocket"],
      auth: token ? { token } : undefined,
      reconnection: false,
    });
    openClients.push(client);
    await waitForConnect(client);
    return client;
  };

  it("rejects unauthenticated socket handshakes", async () => {
    await expect(connect()).rejects.toThrow();
    await expect(connect("bad.jwt.token")).rejects.toThrow();
  });

  it("broadcasts driver location only to assigned bus students and admins, and stops after completion", async () => {
    const startRes = await request(app)
      .post("/api/driver/trips/start")
      .set("Authorization", `Bearer ${driverAToken}`)
      .send({ direction: "PICKUP" });
    const tripId = startRes.body.trip.id;

    const driverClient = await connect(driverAToken);
    const studentAClient = await connect(studentAToken);
    const studentBClient = await connect(studentBToken);
    const adminClient = await connect(adminToken);

    const receivedStudentA: unknown[] = [];
    const receivedStudentB: unknown[] = [];
    const receivedAdmin: unknown[] = [];

    const studentALocPromise = new Promise<void>((resolve) => {
      studentAClient.on("trip:location:updated", (data) => {
        receivedStudentA.push(data);
        resolve();
      });
    });
    const adminLocPromise = new Promise<void>((resolve) => {
      adminClient.on("trip:location:updated", (data) => {
        receivedAdmin.push(data);
        resolve();
      });
    });
    studentBClient.on("trip:location:updated", (data) => receivedStudentB.push(data));

    const ack = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      driverClient.emit(
        "driver:location:update",
        { tripId, latitude: 10.84, longitude: 77.007, accuracy: 12 },
        (res: { ok: boolean; error?: string }) => resolve(res),
      );
    });
    expect(ack.ok).toBe(true);

    await Promise.all([studentALocPromise, adminLocPromise]);
    await new Promise((r) => setTimeout(r, 80));

    expect(receivedStudentA).toHaveLength(1);
    expect(receivedAdmin).toHaveLength(1);
    expect(receivedStudentB).toHaveLength(0); // Isolated: student B is on Bus B!

    // Non-driver cannot emit driver location
    const studentEmitAck = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      studentAClient.emit(
        "driver:location:update",
        { tripId, latitude: 10.85, longitude: 77.005, accuracy: 10 },
        (res: { ok: boolean; error?: string }) => resolve(res),
      );
    });
    expect(studentEmitAck.ok).toBe(false);

    // Complete trip and verify further driver location fails & stops broadcasting
    await request(app)
      .post(`/api/driver/trips/${tripId}/complete`)
      .set("Authorization", `Bearer ${driverAToken}`);

    const postCompleteAck = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      driverClient.emit(
        "driver:location:update",
        { tripId, latitude: 10.86, longitude: 77.004, accuracy: 10 },
        (res: { ok: boolean; error?: string }) => resolve(res),
      );
    });
    expect(postCompleteAck.ok).toBe(false);
    expect(receivedStudentA).toHaveLength(1);
  });
});
