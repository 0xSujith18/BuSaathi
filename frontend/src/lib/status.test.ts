import { describe, expect, it } from "vitest";
import { REQUEST_STATUS, toneOf, TRIP_STATUS } from "./status";

describe("status vocabulary", () => {
  it("covers every request status required by the spec", () => {
    expect(Object.keys(REQUEST_STATUS).sort()).toEqual(
      ["ACCEPTED", "ACKNOWLEDGED", "ANNOUNCED", "CANCELLED", "COMPLETED", "EXPIRED", "MONITORING", "PENDING", "REJECTED"],
    );
  });
  it("covers every trip status required by the spec", () => {
    expect(Object.keys(TRIP_STATUS)).toHaveLength(6);
  });
  it("falls back safely for unknown keys", () => {
    expect(toneOf("trip", "MYSTERY")).toEqual({ label: "MYSTERY", tone: "neutral" });
  });
});
