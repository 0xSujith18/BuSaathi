import { request } from "./api";
import { DEMO_MODE } from "./auth";
import { demoDriverData } from "./demoDriverData";
import type { ApiRoute } from "./routes";
import type { TripStatusKey } from "@/lib/status";

export type VoiceLanguage = "ENGLISH" | "TAMIL";

export interface DriverAssignment {
  bus: { id: string; number: string; plate: string; capacity: number; isActive: boolean } | null;
  route: ApiRoute | null;
  studentCount: number;
  preferredLanguage: VoiceLanguage;
}

export interface DriverTrip {
  id: string;
  busId: string;
  driverId: string;
  routeId: string;
  status: TripStatusKey;
  direction: "PICKUP" | "DROP";
  boardedCount: number;
  latestLatitude: number | null;
  latestLongitude: number | null;
  latestAccuracyM: number | null;
  lastLocationAt: string | null;
  currentStopIndex: number;
  nextStopIndex: number | null;
  distToNextM: number | null;
  etaMin: number | null;
  startedAt: string;
  endedAt: string | null;
  bus: { id: string; number: string; plate: string; capacity: number; studentCount: number };
  route: ApiRoute;
}

export interface VoiceAnnouncement {
  id: string;
  tripId: string;
  pickupRequestId: string;
  language: VoiceLanguage;
  announcementText: string;
  triggerDistanceM: number;
  status: "QUEUED" | "DELIVERED" | "FAILED";
  createdAt: string;
  stopName?: string;
  studentName?: string;
}

export const driverApi = {
  getAssignment: () => DEMO_MODE
    ? Promise.resolve(demoDriverData.getAssignment())
    : request<DriverAssignment>("/api/driver/assignment"),
  updatePreferences: (preferredLanguage: VoiceLanguage) =>
    DEMO_MODE
      ? Promise.resolve(demoDriverData.updatePreferences(preferredLanguage))
      : request<{ preferredLanguage: VoiceLanguage }>("/api/driver/preferences", {
          method: "PATCH",
          body: { preferredLanguage },
        }),
  startTrip: async (direction: "PICKUP" | "DROP" = "PICKUP"): Promise<DriverTrip> =>
    DEMO_MODE
      ? demoDriverData.startTrip(direction)
      : (await request<{ trip: DriverTrip }>("/api/driver/trips/start", { method: "POST", body: { direction } })).trip,
  getActiveTrip: async (): Promise<DriverTrip | null> => DEMO_MODE
    ? demoDriverData.getActiveTrip()
    : (await request<{ trip: DriverTrip | null }>("/api/driver/trips/active")).trip,
  getTripHistory: (page = 1, limit = 20) => DEMO_MODE
    ? Promise.resolve(demoDriverData.getTripHistory(page, limit))
    : request<{ items: DriverTrip[]; total: number; page: number; limit: number }>(
        `/api/driver/trips/history?page=${page}&limit=${limit}`,
      ),
  submitLocation: (
    tripId: string,
    payload: { latitude: number; longitude: number; accuracy: number; timestamp?: string },
  ) => DEMO_MODE
    ? Promise.resolve(demoDriverData.submitLocation(tripId, payload))
    : request<{ trip: DriverTrip }>(`/api/driver/trips/${tripId}/location`, { method: "POST", body: payload }),
  updateStopState: async (
    tripId: string,
    payload: { boardedCount?: number; status?: "ON_ROUTE" | "APPROACHING_STOP" | "DELAYED"; currentStopIndex?: number },
  ): Promise<DriverTrip> => DEMO_MODE
    ? demoDriverData.updateStopState(tripId, payload)
    : (await request<{ trip: DriverTrip }>(`/api/driver/trips/${tripId}/stop`, { method: "POST", body: payload })).trip,
  completeTrip: async (tripId: string): Promise<DriverTrip> => DEMO_MODE
    ? demoDriverData.completeTrip(tripId)
    : (await request<{ trip: DriverTrip }>(`/api/driver/trips/${tripId}/complete`, { method: "POST" })).trip,
  getVoiceAnnouncements: async (tripId?: string): Promise<VoiceAnnouncement[]> => DEMO_MODE
    ? demoDriverData.getVoiceAnnouncements(tripId)
    : (
      await request<{ announcements: VoiceAnnouncement[] }>(
        tripId ? `/api/driver/voice-announcements?tripId=${encodeURIComponent(tripId)}` : "/api/driver/voice-announcements",
      )
    ).announcements,
  markVoiceStatus: async (id: string, status: "DELIVERED" | "FAILED"): Promise<VoiceAnnouncement> => DEMO_MODE
    ? demoDriverData.markVoiceStatus(id, status)
    : (
      await request<{ announcement: VoiceAnnouncement }>(`/api/driver/voice-announcements/${id}/status`, {
        method: "PATCH",
        body: { status },
      })
    ).announcement,
};
