import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { resetEnvCacheForTests } from "../../src/config/env";
import { prisma } from "../../src/config/prisma";

describe("GET /api/health", () => {
  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
    process.env.CLIENT_ORIGIN = "http://localhost:5173";
    resetEnvCacheForTests();
  });

  it("returns 200 when database connectivity succeeds", async () => {
    vi.spyOn(prisma, "$queryRaw").mockResolvedValueOnce([1]);
    const app = createApp(["http://localhost:5173"]);
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("connected");
  });

  it("returns 503 degraded when database connectivity fails", async () => {
    vi.spyOn(prisma, "$queryRaw").mockRejectedValueOnce(new Error("DB unavailable"));
    const app = createApp(["http://localhost:5173"]);
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body.status).toBe("degraded");
    expect(res.body.database).toBe("disconnected");
  });

  it("returns standard error envelope on unknown routes", async () => {
    const app = createApp(["http://localhost:5173"]);
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.message).toContain("Route not found");
  });
});
