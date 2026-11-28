import { describe, expect, it } from "vitest";
import type { StopDto } from "../../src/modules/routes/routes.service";
import { calculateEta, estimateEtaToTargetStop } from "../../src/modules/tracking/eta.service";
import { haversineMeters } from "../../src/shared/utils/geo";

const makeStop = (seq: number, name: string, lat: number, lng: number): StopDto => ({
  id: `stop-${seq}`,
  routeId: "route-1",
  name,
  latitude: lat,
  longitude: lng,
  lat,
  lng,
  sequence: seq,
  createdAt: new Date(),
});

const STOPS: StopDto[] = [
  makeStop(1, "Kinathukadavu Stand", 10.8236, 77.0128),
  makeStop(2, "Aachipatti Junction", 10.835, 77.01),
  makeStop(3, "Vadasithur", 10.847, 77.007),
  makeStop(4, "Sri Eshwar College", 10.87, 77.004),
];

describe("geo and ETA engine", () => {
  it("calculates great-circle Haversine distance accurately", () => {
    expect(haversineMeters({ lat: 10, lng: 77 }, { lat: 10, lng: 77 })).toBe(0);
    expect(haversineMeters({ lat: 10, lng: 77 }, { lat: 11, lng: 77 })).toBeCloseTo(111_195, -2);
  });

  it("identifies current/next stops and computes positive ETA", () => {
    const t0 = new Date("2026-11-26T08:00:00Z");
    const t1 = new Date("2026-11-26T08:00:30Z");

    const eta = calculateEta({
      position: { lat: 10.84, lng: 77.0086 },
      recordedAt: t1,
      stops: STOPS,
      previousPosition: { lat: 10.836, lng: 77.0097, recordedAt: t0 },
      previousStopIndex: 1,
      previousSpeedMps: 10,
    });

    expect(eta.prevIdx).toBe(1);
    expect(eta.nextIdx).toBe(2);
    expect(eta.distToNextM).toBeGreaterThan(500);
    expect(eta.remainingRouteM).toBeGreaterThan(eta.distToNextM);
    expect(eta.etaMin).toBeGreaterThanOrEqual(1);
    expect(eta.estimatedSpeedMps).toBeGreaterThan(2);
  });

  it("advances stop index monotonically when bus reaches arrival radius", () => {
    const eta = calculateEta({
      position: { lat: 10.8351, lng: 77.01 }, // right at Stop 2 (idx 1)
      recordedAt: new Date(),
      stops: STOPS,
      previousStopIndex: 0,
    });

    expect(eta.prevIdx).toBe(1);
    expect(eta.nextIdx).toBe(2);
  });

  it("computes multi-stop ETA to a student's assigned stop", () => {
    const etaToCampus = estimateEtaToTargetStop({ lat: 10.825, lng: 77.012 }, STOPS, 1, 3, 10);
    expect(etaToCampus).not.toBeNull();
    expect(etaToCampus!).toBeGreaterThanOrEqual(5);

    const passedStop = estimateEtaToTargetStop({ lat: 10.86, lng: 77.005 }, STOPS, 3, 1, 10);
    expect(passedStop).toBeNull();
  });
});
