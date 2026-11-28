import { haversineMeters, type LatLng } from "../../shared/utils/geo";
import type { StopDto } from "../routes/routes.service";

const DEFAULT_BUS_SPEED_MPS = 8.33; // ~30 km/h campus shuttle baseline
const MIN_REASONABLE_SPEED_MPS = 2.0; // ~7.2 km/h
const MAX_REASONABLE_SPEED_MPS = 25.0; // ~90 km/h
const STOP_ARRIVAL_RADIUS_M = 150;

export interface EtaCalculationInput {
  position: LatLng;
  recordedAt: Date;
  stops: StopDto[];
  previousPosition?: { lat: number; lng: number; recordedAt: Date } | null;
  previousStopIndex?: number;
  previousSpeedMps?: number | null;
}

export interface EtaCalculationResult {
  prevIdx: number;
  nextIdx: number;
  distToNextM: number;
  remainingRouteM: number;
  etaMin: number;
  estimatedSpeedMps: number;
}

export function estimateSpeedMps(
  current: LatLng,
  recordedAt: Date,
  previousPosition?: { lat: number; lng: number; recordedAt: Date } | null,
  previousSpeedMps?: number | null,
): number {
  const baseline =
    previousSpeedMps &&
    previousSpeedMps >= MIN_REASONABLE_SPEED_MPS &&
    previousSpeedMps <= MAX_REASONABLE_SPEED_MPS
      ? previousSpeedMps
      : DEFAULT_BUS_SPEED_MPS;

  if (!previousPosition) return baseline;

  const dtSec = (recordedAt.getTime() - previousPosition.recordedAt.getTime()) / 1000;
  if (dtSec < 2 || dtSec > 120) return baseline;

  const movedM = haversineMeters({ lat: previousPosition.lat, lng: previousPosition.lng }, current);
  if (movedM < 5) return baseline;

  const instant = Math.min(
    MAX_REASONABLE_SPEED_MPS,
    Math.max(MIN_REASONABLE_SPEED_MPS, movedM / dtSec),
  );
  return Number((0.4 * instant + 0.6 * baseline).toFixed(2));
}

export function calculateEta(input: EtaCalculationInput): EtaCalculationResult {
  const { position, recordedAt, stops } = input;
  if (stops.length === 0) {
    return {
      prevIdx: 0,
      nextIdx: 0,
      distToNextM: 0,
      remainingRouteM: 0,
      etaMin: 1,
      estimatedSpeedMps: DEFAULT_BUS_SPEED_MPS,
    };
  }

  if (stops.length === 1) {
    const dist = Math.round(
      haversineMeters(position, { lat: stops[0].latitude, lng: stops[0].longitude }),
    );
    const speed = estimateSpeedMps(
      position,
      recordedAt,
      input.previousPosition,
      input.previousSpeedMps,
    );
    return {
      prevIdx: 0,
      nextIdx: 0,
      distToNextM: dist,
      remainingRouteM: dist,
      etaMin: Math.max(1, Math.ceil(dist / speed / 60)),
      estimatedSpeedMps: speed,
    };
  }

  const startFloor = Math.min(Math.max(0, input.previousStopIndex ?? 0), stops.length - 2);
  let bestIdx = startFloor;
  let bestScore = Number.POSITIVE_INFINITY;

  // Evaluate route segments starting from previousStopIndex to preserve forward progression
  for (let i = startFloor; i < stops.length - 1; i++) {
    const a = { lat: stops[i].latitude, lng: stops[i].longitude };
    const b = { lat: stops[i + 1].latitude, lng: stops[i + 1].longitude };
    const segLen = Math.max(1, haversineMeters(a, b));
    const da = haversineMeters(position, a);
    const db = haversineMeters(position, b);
    // Triangle excess estimates closeness to segment AB
    const excess = da + db - segLen;
    if (excess < bestScore) {
      bestScore = excess;
      bestIdx = i;
    }
  }

  // Advance if bus is already within arrival radius of stop[bestIdx + 1] and more stops remain
  let prevIdx = bestIdx;
  let nextIdx = Math.min(bestIdx + 1, stops.length - 1);
  const distToCandidateNext = haversineMeters(position, {
    lat: stops[nextIdx].latitude,
    lng: stops[nextIdx].longitude,
  });

  if (distToCandidateNext <= STOP_ARRIVAL_RADIUS_M && nextIdx < stops.length - 1) {
    prevIdx = nextIdx;
    nextIdx = nextIdx + 1;
  }

  const distToNextM = Math.round(
    haversineMeters(position, {
      lat: stops[nextIdx].latitude,
      lng: stops[nextIdx].longitude,
    }),
  );

  let remainingRouteM = distToNextM;
  for (let i = nextIdx; i < stops.length - 1; i++) {
    remainingRouteM += haversineMeters(
      { lat: stops[i].latitude, lng: stops[i].longitude },
      { lat: stops[i + 1].latitude, lng: stops[i + 1].longitude },
    );
  }
  remainingRouteM = Math.round(remainingRouteM);

  const speed = estimateSpeedMps(
    position,
    recordedAt,
    input.previousPosition,
    input.previousSpeedMps,
  );
  const etaMin = Math.max(1, Math.ceil(distToNextM / speed / 60));

  return {
    prevIdx,
    nextIdx,
    distToNextM,
    remainingRouteM,
    etaMin,
    estimatedSpeedMps: speed,
  };
}

export function estimateEtaToTargetStop(
  position: LatLng,
  stops: StopDto[],
  nextIdx: number,
  targetStopIdx: number,
  speedMps: number,
): number | null {
  if (targetStopIdx < nextIdx || targetStopIdx >= stops.length) {
    return null;
  }
  const safeSpeed = speedMps > 0 ? speedMps : DEFAULT_BUS_SPEED_MPS;
  let distM = haversineMeters(position, {
    lat: stops[nextIdx].latitude,
    lng: stops[nextIdx].longitude,
  });
  for (let i = nextIdx; i < targetStopIdx; i++) {
    distM += haversineMeters(
      { lat: stops[i].latitude, lng: stops[i].longitude },
      { lat: stops[i + 1].latitude, lng: stops[i + 1].longitude },
    );
  }
  return Math.max(1, Math.ceil(distM / safeSpeed / 60));
}
