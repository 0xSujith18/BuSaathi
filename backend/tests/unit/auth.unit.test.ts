import { beforeAll, describe, expect, it } from "vitest";
import { resetEnvCacheForTests } from "../../src/config/env";
import { registerSchema } from "../../src/modules/auth/auth.validation";
import { requireRoles } from "../../src/shared/middleware/auth.middleware";
import { ForbiddenError, UnauthorizedError } from "../../src/shared/utils/errors";
import { signAccessToken, verifyAccessToken } from "../../src/shared/utils/jwt";
import { hashPassword, hashToken, verifyPassword } from "../../src/shared/utils/password";

beforeAll(() => {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
  resetEnvCacheForTests();
});

describe("auth unit guarantees", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("Pass1234");
    expect(hash).not.toBe("Pass1234");
    expect(await verifyPassword("Pass1234", hash)).toBe(true);
    expect(await verifyPassword("Wrong123", hash)).toBe(false);
  });

  it("signs and verifies JWT access tokens", () => {
    const token = signAccessToken({ sub: "user-1", role: "STUDENT", email: "s@sece.ac.in" });
    const payload = verifyAccessToken(token);
    expect(payload).toMatchObject({ sub: "user-1", role: "STUDENT", email: "s@sece.ac.in" });
    expect(() => verifyAccessToken("not-a-valid-token")).toThrow(UnauthorizedError);
  });

  it("hashes reset tokens deterministically without storing raw values", () => {
    const raw = "raw-token-value";
    const hashed = hashToken(raw, "secret-key-123456789012345678901234");
    expect(hashed).not.toBe(raw);
    expect(hashed).toHaveLength(64);
  });

  it("validates student registration payload rules matching frontend", () => {
    const valid = registerSchema.safeParse({
      name: "Karthik",
      email: "karthik@sece.ac.in",
      registerNumber: "22CS045",
      department: "CSE",
      year: 3,
      phone: "9876543210",
      password: "Password1",
    });
    expect(valid.success).toBe(true);

    const invalid = registerSchema.safeParse({
      name: "A",
      email: "bad-email",
      registerNumber: "",
      department: "INVALID",
      year: 9,
      phone: "12345",
      password: "short",
    });
    expect(invalid.success).toBe(false);
  });

  it("enforces role authorization middleware", () => {
    const guard = requireRoles("ADMIN");
    let captured: unknown;
    guard(
      { user: { id: "1", name: "S", email: "s@sece.ac.in", role: "STUDENT" } } as never,
      {} as never,
      (err) => {
        captured = err;
      },
    );
    expect(captured).toBeInstanceOf(ForbiddenError);

    let allowedErr: unknown = "unset";
    guard(
      { user: { id: "2", name: "A", email: "a@sece.ac.in", role: "ADMIN" } } as never,
      {} as never,
      (err) => {
        allowedErr = err;
      },
    );
    expect(allowedErr).toBeUndefined();
  });
});
