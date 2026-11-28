import { describe, expect, it } from "vitest";
import { parseEnv } from "../../src/config/env";

const validBase = {
  NODE_ENV: "test",
  PORT: "4000",
  DATABASE_URL: "postgresql://bussaathi:secret@localhost:5432/bussaathi?schema=public",
  JWT_SECRET: "a".repeat(32),
  JWT_EXPIRES_IN: "12h",
  CLIENT_ORIGIN: "http://localhost:5173,http://127.0.0.1:5173",
  DEMO_MODE: "false",
  AI_MONITOR_DISTANCE_M: "2000",
  AI_PREPARE_DISTANCE_M: "1000",
  AI_TRIGGER_DISTANCE_M: "500",
};

describe("env validation", () => {
  it("parses valid configuration and splits CLIENT_ORIGIN", () => {
    const env = parseEnv(validBase);
    expect(env.PORT).toBe(4000);
    expect(env.CLIENT_ORIGINS).toEqual(["http://localhost:5173", "http://127.0.0.1:5173"]);
    expect(env.EFFECTIVE_RESET_SECRET).toBe(validBase.JWT_SECRET);
  });

  it("rejects short JWT_SECRET", () => {
    expect(() => parseEnv({ ...validBase, JWT_SECRET: "short" })).toThrow(/JWT_SECRET/);
  });

  it("rejects DEMO_MODE=true in production", () => {
    expect(() => parseEnv({ ...validBase, NODE_ENV: "production", DEMO_MODE: "true" })).toThrow(
      /DEMO_MODE/,
    );
  });

  it("enforces TRIGGER < PREPARE < MONITOR geofence ordering", () => {
    expect(() =>
      parseEnv({
        ...validBase,
        AI_TRIGGER_DISTANCE_M: "1200",
        AI_PREPARE_DISTANCE_M: "1000",
      }),
    ).toThrow(/AI_TRIGGER_DISTANCE_M/);
  });
});
