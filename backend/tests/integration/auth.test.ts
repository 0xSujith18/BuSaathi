import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { resetEnvCacheForTests } from "../../src/config/env";
import * as emailUtils from "../../src/shared/utils/email";
import type { SendEmailInput } from "../../src/shared/utils/email";
import { hashPassword } from "../../src/shared/utils/password";
import { mockStore } from "../fixtures/mockPrisma";

describe("Auth API integration", () => {
  let sentEmails: SendEmailInput[];
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
    process.env.CLIENT_ORIGIN = "http://localhost:5173";
    resetEnvCacheForTests();
  });

  beforeEach(() => {
    sentEmails = [];
    vi.spyOn(emailUtils, "sendEmail").mockImplementation(async (input) => {
      sentEmails.push(input);
    });
    app = createApp(["http://localhost:5173"]);
  });

  it("registers a student, forces role STUDENT, and rejects duplicates", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Priya S",
      email: "Priya@sece.ac.in",
      registerNumber: "22cs099",
      department: "CSE",
      year: 2,
      phone: "9876543210",
      password: "Password1",
      role: "ADMIN", // must be ignored on server
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe("STUDENT");
    expect(res.body.user.email).toBe("priya@sece.ac.in");
    expect(res.body.user.passwordHash).toBeUndefined();

    const dupEmail = await request(app).post("/api/auth/register").send({
      name: "Other",
      email: "priya@sece.ac.in",
      registerNumber: "22CS100",
      department: "IT",
      year: 2,
      phone: "9876543211",
      password: "Password1",
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error.message).toContain("email");

    const dupReg = await request(app).post("/api/auth/register").send({
      name: "Other",
      email: "other@sece.ac.in",
      registerNumber: "22CS099",
      department: "IT",
      year: 2,
      phone: "9876543211",
      password: "Password1",
    });
    expect(dupReg.status).toBe(409);
    expect(dupReg.body.error.message).toContain("register number");
  });

  it("returns field validation details matching frontend ApiError format", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "bad",
      registerNumber: "",
      department: "CSE",
      year: 3,
      phone: "123",
      password: "abc",
    });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBeTruthy();
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.some((d: { path: string }) => d.path === "email")).toBe(true);
  });

  it("logs in via email or case-insensitive registerNumber and validates /api/auth/me", async () => {
    const passwordHash = await hashPassword("Secret123");
    mockStore.seedUser({
      name: "Vikram",
      email: "vikram@sece.ac.in",
      registerNumber: "22EC010",
      department: "ECE",
      year: 4,
      phone: "9876543219",
      role: "STUDENT",
      passwordHash,
    });

    const emailLogin = await request(app).post("/api/auth/login").send({
      identifier: " VIKRAM@sece.ac.in ",
      password: "Secret123",
    });
    expect(emailLogin.status).toBe(200);
    expect(emailLogin.body.user.role).toBe("STUDENT");

    const regLogin = await request(app).post("/api/auth/login").send({
      identifier: "22ec010",
      password: "Secret123",
    });
    expect(regLogin.status).toBe(200);

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${regLogin.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe("vikram@sece.ac.in");

    const badPass = await request(app).post("/api/auth/login").send({
      identifier: "vikram@sece.ac.in",
      password: "WrongPassword1",
    });
    expect(badPass.status).toBe(401);

    const unauthMe = await request(app).get("/api/auth/me");
    expect(unauthMe.status).toBe(401);
  });

  it("handles non-enumerating forgot-password and single-use reset-password", async () => {
    const passwordHash = await hashPassword("OldPass123");
    mockStore.seedUser({
      name: "Driver Test",
      email: "driver@sece.ac.in",
      role: "DRIVER",
      phone: "9876543222",
      passwordHash,
    });

    // Non-existent account returns identical 200 without sending email
    const unknownRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "nobody@sece.ac.in" });
    expect(unknownRes.status).toBe(200);
    expect(sentEmails).toHaveLength(0);

    // Existing account triggers reset email
    const knownRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "driver@sece.ac.in" });
    expect(knownRes.status).toBe(200);
    expect(sentEmails).toHaveLength(1);

    const match = sentEmails[0].text.match(/token=([a-f0-9]+)/);
    expect(match).not.toBeNull();
    const rawToken = decodeURIComponent(match![1]);

    const resetRes = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: rawToken, password: "NewPassword9" });
    expect(resetRes.status).toBe(200);

    // Token cannot be reused
    const reuseRes = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: rawToken, password: "AnotherPassword9" });
    expect(reuseRes.status).toBe(400);

    // New password works, old does not
    const oldLogin = await request(app)
      .post("/api/auth/login")
      .send({ identifier: "driver@sece.ac.in", password: "OldPass123" });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post("/api/auth/login")
      .send({ identifier: "driver@sece.ac.in", password: "NewPassword9" });
    expect(newLogin.status).toBe(200);
  });
});
