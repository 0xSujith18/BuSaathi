import { request } from "./api";
import { DEMO_MODE } from "./auth";
import type { RequestStatusKey } from "@/lib/status";
import { demoStudentData } from "./demoStudentData";

export interface PickupRequestItem {
  id: string;
  studentId: string;
  tripId: string;
  stopId: string;
  status: RequestStatusKey;
  createdAt: string;
  expiresAt: string;
  monitoringAt: string | null;
  announcedAt: string | null;
  respondedAt: string | null;
  completedAt: string | null;
  student?: { id: string; name: string; registerNumber?: string; department?: string; year?: number; phone?: string };
  stop?: { id: string; name: string; sequence: number; latitude: number; longitude: number };
  trip?: { id: string; busId: string; busNumber: string; routeId: string; routeName: string; status: string };
}

export const pickupRequestsApi = {
  create: async (stopId: string, tripId?: string): Promise<PickupRequestItem> => {
    if (DEMO_MODE) return demoStudentData.createPickupRequest(stopId);
    return (await request<{ request: PickupRequestItem }>("/api/student/pickup-requests", {
      method: "POST",
      body: { stopId, ...(tripId ? { tripId } : {}) },
    })).request;
  },
  listStudent: async (): Promise<PickupRequestItem[]> => DEMO_MODE
    ? demoStudentData.listPickupRequests()
    : (await request<{ requests: PickupRequestItem[] }>("/api/student/pickup-requests")).requests,
  cancelStudent: async (id: string): Promise<PickupRequestItem> => DEMO_MODE
    ? demoStudentData.cancelPickupRequest(id)
    : (await request<{ request: PickupRequestItem }>(`/api/student/pickup-requests/${id}/cancel`, { method: "PATCH" })).request,

  listDriver: async (tripId?: string): Promise<PickupRequestItem[]> => DEMO_MODE
    ? demoStudentData.listPickupRequests()
    :
    (
      await request<{ requests: PickupRequestItem[] }>(
        tripId ? `/api/driver/pickup-requests?tripId=${encodeURIComponent(tripId)}` : "/api/driver/pickup-requests",
      )
    ).requests,
  acknowledge: async (id: string): Promise<PickupRequestItem> => DEMO_MODE
    ? demoStudentData.updateDriverPickupRequest(id, "ACKNOWLEDGED")
    : (await request<{ request: PickupRequestItem }>(`/api/driver/pickup-requests/${id}/acknowledge`, { method: "PATCH" })).request,
  accept: async (id: string): Promise<PickupRequestItem> => DEMO_MODE
    ? demoStudentData.updateDriverPickupRequest(id, "ACCEPTED")
    : (await request<{ request: PickupRequestItem }>(`/api/driver/pickup-requests/${id}/accept`, { method: "PATCH" })).request,
  reject: async (id: string): Promise<PickupRequestItem> => DEMO_MODE
    ? demoStudentData.updateDriverPickupRequest(id, "REJECTED")
    : (await request<{ request: PickupRequestItem }>(`/api/driver/pickup-requests/${id}/reject`, { method: "PATCH" })).request,
  complete: async (id: string): Promise<PickupRequestItem> => DEMO_MODE
    ? demoStudentData.updateDriverPickupRequest(id, "COMPLETED")
    : (await request<{ request: PickupRequestItem }>(`/api/driver/pickup-requests/${id}/complete`, { method: "PATCH" })).request,
};
