import { request } from "./api";
import type { ApiRoute, ApiStop } from "./routes";
import type { TripStatusKey } from "@/lib/status";

export interface StudentTrackResponse {
  assigned: boolean;
  bus: { id: string; number: string; plate: string; capacity: number } | null;
  driver: { id: string; name: string; phone?: string } | null;
  route: ApiRoute | null;
  myStop: (ApiStop & { stopIndex: number }) | null;
  trip: {
    id: string;
    status: TripStatusKey;
    direction: "PICKUP" | "DROP";
    boardedCount: number;
    startedAt: string;
  } | null;
  liveState: {
    pos: { lat: number; lng: number } | null;
    status: TripStatusKey;
    prevIdx: number;
    nextIdx: number;
    distToNextM: number | null;
    etaMin: number | null;
    etaToMyStopMin: number | null;
    away: number | null;
    lastLocationAt: string | null;
    accuracyM: number | null;
  } | null;
}

export const studentApi = {
  getOverview: () => request<StudentTrackResponse>("/api/student/overview"),
  getTrack: () => request<StudentTrackResponse>("/api/student/track"),
  getRoute: () =>
    request<{
      assigned: boolean;
      bus: StudentTrackResponse["bus"];
      driver: StudentTrackResponse["driver"];
      route: ApiRoute | null;
      myStop: StudentTrackResponse["myStop"];
    }>("/api/student/route"),
};
