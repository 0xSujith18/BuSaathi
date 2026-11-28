import { BUSES, DEMO_DRIVER_BUS, getRoute, liveState } from "./demoFleet";
import type { ApiRoute } from "./routes";
import type { DriverAssignment, DriverTrip, VoiceAnnouncement, VoiceLanguage } from "./driver";
import type { TripStatusKey } from "@/lib/status";

function requireAssignedBus() {
  const bus = BUSES.find((item) => item.id === DEMO_DRIVER_BUS);
  if (!bus) throw new Error("The demo driver bus is missing from the sample fleet.");
  return bus;
}

const assignedBus = requireAssignedBus();
const routeForBus = getRoute(assignedBus.routeId);
const apiRoute: ApiRoute = {
  id: routeForBus.id,
  name: routeForBus.name,
  isActive: true,
  stops: routeForBus.stops.map((stop, index) => ({
    id: `${routeForBus.id}-stop-${index + 1}`,
    routeId: routeForBus.id,
    name: stop.name,
    sequence: index + 1,
    latitude: stop.lat,
    longitude: stop.lng,
    lat: stop.lat,
    lng: stop.lng,
  })),
};

let preferredLanguage: VoiceLanguage = "TAMIL";
let activeTrip: DriverTrip | null = null;
let nextTripNumber = 1;
let manualPosition = false;
let manualStopIndex = false;
const announcements: VoiceAnnouncement[] = [{
  id: "demo-voice-announcement-1",
  tripId: "demo-trip-history-1",
  pickupRequestId: "demo-request-3-48",
  language: "TAMIL",
  announcementText: "Demo pickup reminder for the next stop.",
  triggerDistanceM: 420,
  status: "DELIVERED",
  createdAt: new Date(Date.now() - 42 * 60_000).toISOString(),
  stopName: apiRoute.stops[2]?.name,
  studentName: "Demo Student",
}];

const snapshot = (now = Date.now()) => liveState(assignedBus, now);

function createTrip(id: string, startedAt: string, status: TripStatusKey, endedAt: string | null = null): DriverTrip {
  const state = snapshot();
  return {
    id,
    busId: assignedBus.id,
    driverId: "demo-driver",
    routeId: apiRoute.id,
    status,
    direction: "PICKUP",
    boardedCount: assignedBus.boarded,
    latestLatitude: state.pos.lat,
    latestLongitude: state.pos.lng,
    latestAccuracyM: 12,
    lastLocationAt: new Date().toISOString(),
    currentStopIndex: state.prevIdx,
    nextStopIndex: state.nextIdx,
    distToNextM: state.distToNextM,
    etaMin: state.etaMin,
    startedAt,
    endedAt,
    bus: {
      id: assignedBus.id,
      number: assignedBus.number,
      plate: assignedBus.plate,
      capacity: 45,
      studentCount: assignedBus.students,
    },
    route: apiRoute,
  };
}

let history: DriverTrip[] = [
  createTrip("demo-trip-history-1", new Date(Date.now() - 24 * 60 * 60_000).toISOString(), "COMPLETED", new Date(Date.now() - 23 * 60 * 60_000).toISOString()),
];

export const demoDriverData = {
  getAssignment(): DriverAssignment {
    return {
      bus: {
        id: assignedBus.id,
        number: assignedBus.number,
        plate: assignedBus.plate,
        capacity: 45,
        isActive: true,
      },
      route: apiRoute,
      studentCount: assignedBus.students,
      preferredLanguage,
    };
  },

  updatePreferences(language: VoiceLanguage) {
    if (language !== "ENGLISH" && language !== "TAMIL") throw new Error("Choose English or Tamil.");
    preferredLanguage = language;
    return { preferredLanguage };
  },

  startTrip(direction: "PICKUP" | "DROP" = "PICKUP"): DriverTrip {
    if (activeTrip) throw new Error("A demo trip is already active.");
    if (direction !== "PICKUP" && direction !== "DROP") throw new Error("Choose a valid trip direction.");
    manualPosition = false;
    manualStopIndex = false;
    activeTrip = { ...createTrip(`demo-trip-live-${nextTripNumber++}`, new Date().toISOString(), "ON_ROUTE"), direction };
    return activeTrip;
  },

  getActiveTrip(): DriverTrip | null {
    if (!activeTrip) return null;
    const state = snapshot();
    activeTrip = {
      ...activeTrip,
      status: activeTrip.status === "DELAYED" ? "DELAYED" : state.status,
      latestLatitude: manualPosition ? activeTrip.latestLatitude : state.pos.lat,
      latestLongitude: manualPosition ? activeTrip.latestLongitude : state.pos.lng,
      distToNextM: state.distToNextM,
      etaMin: state.etaMin,
      ...(manualStopIndex ? {} : { currentStopIndex: state.prevIdx, nextStopIndex: state.nextIdx }),
    };
    return { ...activeTrip };
  },

  getTripHistory(page = 1, limit = 20) {
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const start = (safePage - 1) * safeLimit;
    return { items: history.slice(start, start + safeLimit), total: history.length, page: safePage, limit: safeLimit };
  },

  submitLocation(tripId: string, payload: { latitude: number; longitude: number; accuracy: number; timestamp?: string }) {
    if (!activeTrip || activeTrip.id !== tripId) throw new Error("No matching active demo trip.");
    if (!Number.isFinite(payload.latitude) || payload.latitude < -90 || payload.latitude > 90) throw new Error("Latitude must be between -90 and 90.");
    if (!Number.isFinite(payload.longitude) || payload.longitude < -180 || payload.longitude > 180) throw new Error("Longitude must be between -180 and 180.");
    if (!Number.isFinite(payload.accuracy) || payload.accuracy < 0) throw new Error("Location accuracy must be a non-negative number.");
    activeTrip = {
      ...activeTrip,
      latestLatitude: payload.latitude,
      latestLongitude: payload.longitude,
      latestAccuracyM: payload.accuracy,
      lastLocationAt: payload.timestamp ?? new Date().toISOString(),
    };
    manualPosition = true;
    return { trip: { ...activeTrip } };
  },

  updateStopState(
    tripId: string,
    payload: { boardedCount?: number; status?: "ON_ROUTE" | "APPROACHING_STOP" | "DELAYED"; currentStopIndex?: number },
  ): DriverTrip {
    if (!activeTrip || activeTrip.id !== tripId) throw new Error("No matching active demo trip.");
    if (payload.boardedCount !== undefined && (!Number.isInteger(payload.boardedCount) || payload.boardedCount < 0 || payload.boardedCount > activeTrip.bus.capacity)) {
      throw new Error(`Boarded count must be between 0 and ${activeTrip.bus.capacity}.`);
    }
    if (payload.currentStopIndex !== undefined && (!Number.isInteger(payload.currentStopIndex) || payload.currentStopIndex < 0 || payload.currentStopIndex >= activeTrip.route.stops.length)) {
      throw new Error("Choose a stop on the assigned route.");
    }
    activeTrip = {
      ...activeTrip,
      ...(payload.boardedCount !== undefined ? { boardedCount: payload.boardedCount } : {}),
      ...(payload.status ? { status: payload.status } : {}),
      ...(payload.currentStopIndex !== undefined
        ? { currentStopIndex: payload.currentStopIndex, nextStopIndex: payload.currentStopIndex + 1 < activeTrip.route.stops.length ? payload.currentStopIndex + 1 : null }
        : {}),
    };
    if (payload.currentStopIndex !== undefined) manualStopIndex = true;
    return { ...activeTrip };
  },

  completeTrip(tripId: string): DriverTrip {
    if (!activeTrip || activeTrip.id !== tripId) throw new Error("No matching active demo trip.");
    const completed = { ...activeTrip, status: "COMPLETED" as const, endedAt: new Date().toISOString() };
    history = [completed, ...history];
    activeTrip = null;
    manualPosition = false;
    manualStopIndex = false;
    return completed;
  },

  getVoiceAnnouncements(tripId?: string): VoiceAnnouncement[] {
    return announcements
      .filter((announcement) => !tripId || announcement.tripId === tripId)
      .map((announcement) => ({ ...announcement }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  markVoiceStatus(id: string, status: "DELIVERED" | "FAILED"): VoiceAnnouncement {
    const announcement = announcements.find((item) => item.id === id);
    if (!announcement) throw new Error("Voice announcement was not found.");
    announcement.status = status;
    return { ...announcement };
  },
};
