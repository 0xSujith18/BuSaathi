import { beforeEach, describe, expect, it } from "vitest";
import { demoDriverData } from "./demoDriverData";

describe("driver demo operations", () => {
  beforeEach(() => {
    const active = demoDriverData.getActiveTrip();
    if (active) demoDriverData.completeTrip(active.id);
  });

  it("supports a session trip lifecycle and validates passenger counts", () => {
    const trip = demoDriverData.startTrip("PICKUP");
    expect(demoDriverData.getActiveTrip()?.id).toBe(trip.id);
    expect(() => demoDriverData.updateStopState(trip.id, { boardedCount: trip.bus.capacity + 1 })).toThrow("Boarded count");
    expect(demoDriverData.updateStopState(trip.id, { boardedCount: 20 }).boardedCount).toBe(20);

    expect(demoDriverData.completeTrip(trip.id).status).toBe("COMPLETED");
    expect(demoDriverData.getActiveTrip()).toBeNull();
    expect(demoDriverData.getTripHistory().items[0]?.id).toBe(trip.id);
  });

  it("stores supported voice preferences in demo state", () => {
    expect(demoDriverData.updatePreferences("ENGLISH").preferredLanguage).toBe("ENGLISH");
    expect(demoDriverData.getAssignment().preferredLanguage).toBe("ENGLISH");
  });
});
