import { describe, expect, it } from "vitest";
import { BUSES, estimateEtaToStop, liveState } from "./demoFleet";

describe("demo route ETA", () => {
  it("uses the current route progress to estimate the next stop", () => {
    const bus = BUSES.find((item) => item.active);
    if (!bus) throw new Error("Expected an active sample bus.");
    const state = liveState(bus, 0);

    expect(estimateEtaToStop(state, state.nextIdx)).toBe(state.etaMin);
  });

  it("does not return an ETA for a stop already passed or an inactive bus", () => {
    const activeBus = BUSES.find((item) => item.active);
    const inactiveBus = BUSES.find((item) => !item.active);
    if (!activeBus || !inactiveBus) throw new Error("Expected active and inactive sample buses.");

    const activeState = liveState(activeBus, 0);
    const inactiveState = liveState(inactiveBus, 0);
    expect(estimateEtaToStop(activeState, activeState.prevIdx)).toBeNull();
    expect(estimateEtaToStop(inactiveState, inactiveState.nextIdx)).toBeNull();
  });
});
