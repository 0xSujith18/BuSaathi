/**
 * DEMO SIMULATION ONLY (VITE_DEMO_MODE=true). Illustrative coordinates and fictional drivers so the
 * tracking UI can be demonstrated before real driver phones are sending location. Never used otherwise.
 */
import { useEffect, useState } from "react";
import { haversineMeters, type LatLng } from "@/utils/geo";
import type { TripStatusKey } from "@/lib/status";

export interface Stop extends LatLng { name: string }
export interface FleetRoute { id: string; name: string; stops: Stop[] }
export interface FleetBus { id: string; number: string; plate: string; driver: string; routeId: string; active: boolean; offset: number; students: number; boarded: number }

export const ROUTES: FleetRoute[] = [
  { id: "r-kin", name: "Kinathukadavu to College", stops: [
    { name: "Kinathukadavu Bus Stand", lat: 10.8236, lng: 77.0128 }, { name: "Aachipatti Junction", lat: 10.8350, lng: 77.0100 },
    { name: "Vadasithur", lat: 10.8470, lng: 77.0070 }, { name: "Eshwar Nagar", lat: 10.8590, lng: 77.0050 }, { name: "Sri Eshwar College", lat: 10.8700, lng: 77.0040 } ] },
  { id: "r-pol", name: "Pollachi to College", stops: [
    { name: "Pollachi Bus Stand", lat: 10.6609, lng: 77.0048 }, { name: "Mahalingapuram", lat: 10.6760, lng: 77.0110 },
    { name: "Sethumadai Road", lat: 10.7300, lng: 77.0150 }, { name: "Kinathukadavu Bypass", lat: 10.8236, lng: 77.0128 }, { name: "Sri Eshwar College", lat: 10.8700, lng: 77.0040 } ] },
  { id: "r-cbe", name: "Coimbatore to College", stops: [
    { name: "Gandhipuram", lat: 11.0183, lng: 76.9725 }, { name: "Ukkadam", lat: 10.9890, lng: 76.9610 },
    { name: "Eachanari", lat: 10.9250, lng: 76.9830 }, { name: "Madukkarai Road", lat: 10.9000, lng: 76.9950 }, { name: "Sri Eshwar College", lat: 10.8700, lng: 77.0040 } ] },
];

export const BUSES: FleetBus[] = [
  { id: "b1", number: "SECE-01", plate: "TN 38 AB 1201", driver: "Murugan K", routeId: "r-pol", active: true, offset: 140, students: 42, boarded: 31 },
  { id: "b2", number: "SECE-02", plate: "TN 38 AB 1202", driver: "Selvam R", routeId: "r-kin", active: true, offset: 60, students: 38, boarded: 22 },
  { id: "b3", number: "SECE-03", plate: "TN 38 AB 1203", driver: "Prakash S", routeId: "r-cbe", active: false, offset: 0, students: 45, boarded: 0 },
];
/** The demo student rides SECE-02 and boards at the fourth stop. */
export const DEMO_STUDENT = { busId: "b2", stopIndex: 3 };
export const DEMO_DRIVER_BUS = "b2";

export const CYCLE_S = 600;
export const getRoute = (id: string) => ROUTES.find((r) => r.id === id)!;

export function useClock(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(i); }, [ms]);
  return now;
}

export interface LiveState {
  bus: FleetBus; route: FleetRoute; pos: LatLng; status: TripStatusKey;
  prevIdx: number; nextIdx: number; distToNextM: number; etaMin: number; progress: number;
}

export function liveState(bus: FleetBus, nowMs: number): LiveState {
  const route = getRoute(bus.routeId);
  const cum = [0];
  for (let i = 1; i < route.stops.length; i++) cum.push(cum[i - 1] + haversineMeters(route.stops[i - 1], route.stops[i]));
  const total = cum[cum.length - 1];
  const progress = bus.active ? ((nowMs / 1000 + bus.offset) % CYCLE_S) / CYCLE_S : 0;
  const d = progress * total;
  let i = 0;
  while (i < cum.length - 2 && d >= cum[i + 1]) i++;
  const seg = cum[i + 1] - cum[i];
  const f = seg > 0 ? (d - cum[i]) / seg : 0;
  const a = route.stops[i], b = route.stops[i + 1];
  const pos = { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
  const distToNextM = cum[i + 1] - d;
  const speed = total / CYCLE_S;
  const etaMin = Math.max(1, Math.ceil(distToNextM / speed / 60));
  const status: TripStatusKey = !bus.active ? "NOT_STARTED" : distToNextM < 500 ? "APPROACHING_STOP" : "ON_ROUTE";
  return { bus, route, pos, status, prevIdx: i, nextIdx: i + 1, distToNextM, etaMin, progress };
}

export function estimateEtaToStop(state: LiveState, stopIndex: number): number | null {
  if (!state.bus.active || stopIndex <= state.prevIdx || stopIndex >= state.route.stops.length) return null;
  const nextStop = state.route.stops[state.nextIdx];
  if (!nextStop) return null;

  let distance = haversineMeters(state.pos, nextStop);
  for (let index = state.nextIdx; index < stopIndex; index++) {
    const from = state.route.stops[index];
    const to = state.route.stops[index + 1];
    if (!from || !to) return null;
    distance += haversineMeters(from, to);
  }

  const routeDistance = state.route.stops.slice(1).reduce((sum, stop, index) => {
    const previous = state.route.stops[index];
    return previous ? sum + haversineMeters(previous, stop) : sum;
  }, 0);
  const speedMps = routeDistance / CYCLE_S;
  return speedMps > 0 ? Math.max(1, Math.ceil(distance / speedMps / 60)) : null;
}
