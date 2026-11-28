import { request } from "./api";
import { DEMO_MODE } from "./auth";
import { demoOperationsData } from "./demoOperationsData";
import type { ApiRoute, ApiStop } from "./routes";
import type { VoiceLanguage } from "./driver";
import type { TripStatusKey } from "@/lib/status";

export interface AdminDashboardMetrics {
  totalStudents: number;
  totalDrivers: number;
  totalBuses: number;
  totalRoutes: number;
  activeTrips: number;
  pickupRequests: number;
  completedTrips: number;
}

export interface AdminTrackedVehicle {
  bus: { id: string; number: string; plate: string; capacity: number; active: boolean; students: number; boarded: number };
  driver: { id: string; name: string; phone?: string } | null;
  route: ApiRoute | null;
  trip: { id: string; status: TripStatusKey; direction: "PICKUP" | "DROP"; startedAt: string } | null;
  liveState: {
    pos: { lat: number; lng: number } | null;
    status: TripStatusKey;
    prevIdx: number;
    nextIdx: number;
    distToNextM: number | null;
    etaMin: number | null;
    lastLocationAt: string | null;
  } | null;
}

export interface AdminStudent {
  id: string;
  name: string;
  email: string;
  phone?: string;
  registerNumber?: string;
  department?: string;
  year?: number;
  isActive: boolean;
  assignment: {
    busId: string;
    routeId: string;
    stopId: string;
    bus?: { id: string; number: string; plate: string };
    route?: { id: string; name: string };
    stop?: { id: string; name: string; sequence: number };
  } | null;
}

export interface AdminDriver {
  id: string;
  name: string;
  email: string;
  phone?: string;
  isActive: boolean;
  employeeId?: string;
  preferredLanguage: VoiceLanguage;
  isAvailable: boolean;
  assignedBusId?: string;
  assignedBus?: { id: string; number: string; plate: string; routeId?: string; routeName?: string };
}

export interface AdminBus {
  id: string;
  number: string;
  plate: string;
  capacity: number;
  assignedDriverId?: string;
  assignedRouteId?: string;
  isActive: boolean;
  assignedDriver?: { id: string; name: string; email: string; phone?: string };
  assignedRoute?: { id: string; name: string };
  studentCount: number;
}

export interface OverviewReport {
  summary: {
    totalTrips: number;
    completedTrips: number;
    completionRatePct: number;
    totalPickupRequests: number;
    acceptedPickupRequests: number;
    avgTripDurationMin: number;
  };
  tripsByDay: { date: string; total: number; completed: number }[];
  requestsByStatus: { status: string; count: number }[];
  busUtilization: { busNumber: string; capacity: number; assignedStudents: number; utilizationPct: number }[];
}

export interface StudentsReport {
  total: number;
  assigned: number;
  unassigned: number;
  byDepartment: { department: string; count: number }[];
  byYear: { year: number; count: number }[];
  byRoute: { routeName: string; count: number }[];
}

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") s.set(k, String(v));
  }
  const str = s.toString();
  return str ? `?${str}` : "";
};

export const adminApi = {
  getDashboard: () => DEMO_MODE
    ? Promise.resolve(demoOperationsData.getDashboard())
    : request<AdminDashboardMetrics>("/api/admin/dashboard"),
  getTracking: async (search?: string, filter: "all" | "active" | "inactive" = "all") =>
    DEMO_MODE
      ? demoOperationsData.getTracking(search, filter)
      : (await request<{ vehicles: AdminTrackedVehicle[] }>(`/api/admin/tracking${qs({ search, filter })}`)).vehicles,
  listTrips: (params: { status?: string; busId?: string; page?: number; limit?: number } = {}) => DEMO_MODE
    ? Promise.resolve(demoOperationsData.listTrips(params))
    : request<{ items: Array<{ id: string; status: TripStatusKey; direction: string; boardedCount: number; startedAt: string; endedAt: string | null; bus: { number: string }; driver: { name: string }; route: { name: string } }>; total: number }>(
        `/api/admin/trips${qs(params)}`,
      ),

  listStudents: (params: { search?: string; department?: string; year?: number; assigned?: boolean; page?: number; limit?: number } = {}) => DEMO_MODE
    ? Promise.resolve(demoOperationsData.listStudents(params))
    : request<{ items: AdminStudent[]; total: number }>(`/api/admin/students${qs(params)}`),
  createStudent: (body: { name: string; email: string; registerNumber: string; department: string; year: number; phone: string; password?: string }) => {
    if (DEMO_MODE) {
      const { password: _ignored, ...sample } = body;
      return Promise.resolve({ student: demoOperationsData.createStudent(sample) });
    }
    if (!body.password) return Promise.reject(new Error("Initial password is required."));
    return request<{ student: AdminStudent }>("/api/admin/students", { method: "POST", body: { ...body, password: body.password } });
  },
  updateStudent: (id: string, body: Partial<{ name: string; department: string; year: number; phone: string; isActive: boolean }>) => DEMO_MODE
    ? Promise.resolve({ student: demoOperationsData.updateStudent(id, body) })
    : request<{ student: AdminStudent }>(`/api/admin/students/${id}`, { method: "PATCH", body }),
  assignStudent: (id: string, body: { busId: string; routeId: string; stopId: string } | { busId: null }) => DEMO_MODE
    ? Promise.resolve(demoOperationsData.assignStudent(id, body))
    : request(`/api/admin/students/${id}/assignment`, { method: "PATCH", body }),

  listDrivers: (params: { search?: string; page?: number; limit?: number } = {}) => DEMO_MODE
    ? Promise.resolve(demoOperationsData.listDrivers(params))
    : request<{ items: AdminDriver[]; total: number }>(`/api/admin/drivers${qs(params)}`),
  createDriver: (body: { name: string; email: string; phone: string; password?: string; employeeId?: string; preferredLanguage?: VoiceLanguage }) => {
    if (DEMO_MODE) {
      const { password: _ignored, ...sample } = body;
      return Promise.resolve({ driver: demoOperationsData.createDriver(sample) });
    }
    if (!body.password) return Promise.reject(new Error("Initial password is required."));
    return request<{ driver: AdminDriver }>("/api/admin/drivers", { method: "POST", body: { ...body, password: body.password } });
  },
  updateDriver: (id: string, body: Partial<{ name: string; phone: string; preferredLanguage: VoiceLanguage; isAvailable: boolean; isActive: boolean }>) => DEMO_MODE
    ? Promise.resolve({ driver: demoOperationsData.updateDriver(id, body) })
    : request<{ driver: AdminDriver }>(`/api/admin/drivers/${id}`, { method: "PATCH", body }),

  listBuses: (params: { search?: string; page?: number; limit?: number } = {}) => DEMO_MODE
    ? Promise.resolve(demoOperationsData.listBuses(params))
    : request<{ items: AdminBus[]; total: number }>(`/api/admin/buses${qs(params)}`),
  createBus: (body: { number: string; plate: string; capacity: number; assignedDriverId?: string | null; assignedRouteId?: string | null }) => DEMO_MODE
    ? Promise.resolve({ bus: demoOperationsData.createBus(body) })
    : request<{ bus: AdminBus }>("/api/admin/buses", { method: "POST", body }),
  updateBus: (id: string, body: Partial<{ number: string; plate: string; capacity: number; assignedDriverId: string | null; assignedRouteId: string | null; isActive: boolean }>) => DEMO_MODE
    ? Promise.resolve({ bus: demoOperationsData.updateBus(id, body) })
    : request<{ bus: AdminBus }>(`/api/admin/buses/${id}`, { method: "PATCH", body }),

  createRoute: async (body: { name: string; description?: string; stops?: Array<{ name: string; latitude: number; longitude: number }> }): Promise<ApiRoute> => DEMO_MODE
    ? demoOperationsData.createRoute(body)
    : (await request<{ route: ApiRoute }>("/api/admin/routes", { method: "POST", body })).route,
  deleteRoute: (id: string) => DEMO_MODE
    ? Promise.resolve(demoOperationsData.deleteRoute(id))
    : request(`/api/admin/routes/${id}`, { method: "DELETE" }),
  addStop: async (routeId: string, body: { name: string; latitude: number; longitude: number; sequence?: number }): Promise<ApiStop> => DEMO_MODE
    ? demoOperationsData.addStop(routeId, body)
    : (await request<{ stop: ApiStop }>(`/api/admin/routes/${routeId}/stops`, { method: "POST", body })).stop,
  updateStop: async (id: string, body: { name?: string; latitude?: number; longitude?: number; sequence?: number }): Promise<ApiStop> => DEMO_MODE
    ? demoOperationsData.updateStop(id, body)
    : (await request<{ stop: ApiStop }>(`/api/admin/stops/${id}`, { method: "PATCH", body })).stop,
  deleteStop: (id: string) => DEMO_MODE
    ? Promise.resolve(demoOperationsData.deleteStop(id))
    : request(`/api/admin/stops/${id}`, { method: "DELETE" }),

  getOverviewReport: (from?: string, to?: string) => DEMO_MODE
    ? Promise.resolve(demoOperationsData.getOverviewReport(from, to))
    : request<OverviewReport>(`/api/admin/reports/overview${qs({ from, to })}`),
  getStudentsReport: () => DEMO_MODE
    ? Promise.resolve(demoOperationsData.getStudentsReport())
    : request<StudentsReport>("/api/admin/reports/students"),
};
