import { describe, expect, it } from "vitest";
import { haversineMeters } from "./geo";
describe("haversineMeters", () => {
  it("is 0 for the same point", () => expect(haversineMeters({ lat: 10, lng: 77 }, { lat: 10, lng: 77 })).toBe(0));
  it("one degree of latitude is about 111 km", () => expect(haversineMeters({ lat: 10, lng: 77 }, { lat: 11, lng: 77 })).toBeCloseTo(111_195, -2));
});
