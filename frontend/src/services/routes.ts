import { request } from "./api";
import { DEMO_MODE } from "./auth";
import { demoOperationsData } from "./demoOperationsData";

export interface ApiStop {
  id: string;
  routeId: string;
  name: string;
  latitude: number;
  longitude: number;
  lat: number;
  lng: number;
  sequence: number;
}

export interface ApiRoute {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  stops: ApiStop[];
  busCount?: number;
  studentCount?: number;
}

export const routesApi = {
  list: async (): Promise<ApiRoute[]> => DEMO_MODE
    ? demoOperationsData.listRoutes()
    : (await request<{ routes: ApiRoute[] }>("/api/routes")).routes,
  get: async (id: string): Promise<ApiRoute> => (await request<{ route: ApiRoute }>(`/api/routes/${id}`)).route,
};
