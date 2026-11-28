import type {
  AdminBus,
  AdminDashboardMetrics,
  AdminDriver,
  AdminStudent,
  AdminTrackedVehicle,
  OverviewReport,
  StudentsReport,
} from "./admin";
import { demoStudentData } from "./demoStudentData";
import { BUSES, ROUTES, liveState } from "./demoFleet";
import type { ApiRoute, ApiStop } from "./routes";
import type { VoiceLanguage } from "./driver";
import type { TripStatusKey } from "@/lib/status";

interface StudentRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  registerNumber: string;
  department: string;
  year: number;
  isActive: boolean;
  busId: string | null;
  routeId: string | null;
  stopId: string | null;
}

interface TripRecord {
  id: string;
  status: TripStatusKey;
  direction: "PICKUP" | "DROP";
  boardedCount: number;
  startedAt: string;
  endedAt: string | null;
  busId: string;
  driverId: string;
  routeId: string;
}

const driverIdForBus = (busId: string) => `demo-driver-${busId}`;
let nextId = 1;

let routes: ApiRoute[] = ROUTES.map((route) => ({
  id: route.id,
  name: route.name,
  isActive: true,
  stops: route.stops.map((stop, index) => ({
    id: `${route.id}-stop-${index + 1}`,
    routeId: route.id,
    name: stop.name,
    sequence: index + 1,
    latitude: stop.lat,
    longitude: stop.lng,
    lat: stop.lat,
    lng: stop.lng,
  })),
}));

let drivers: AdminDriver[] = BUSES.map((bus, index) => ({
  id: driverIdForBus(bus.id),
  name: bus.driver,
  email: `${bus.driver.toLowerCase().replaceAll(" ", ".")}@demo.bussaathi.local`,
  phone: `90000000${String(index + 11).padStart(2, "0")}`,
  employeeId: `DEMO-D${String(index + 1).padStart(3, "0")}`,
  preferredLanguage: index === 1 ? "TAMIL" : "ENGLISH",
  isActive: true,
  isAvailable: bus.active,
  assignedBusId: bus.id,
}));

let buses: AdminBus[] = BUSES.map((bus) => ({
  id: bus.id,
  number: bus.number,
  plate: bus.plate,
  capacity: 45,
  assignedDriverId: driverIdForBus(bus.id),
  assignedRouteId: bus.routeId,
  isActive: true,
  studentCount: 0,
}));

let students: StudentRecord[] = [
  { id: "demo-student", name: "Demo Student", email: "student@bussaathi.local", phone: "9000000001", registerNumber: "DEMO0001", department: "CSE", year: 3, isActive: true, busId: "b2", routeId: "r-kin", stopId: "r-kin-stop-4" },
  { id: "demo-student-2", name: "Kavya S", email: "kavya.s@demo.bussaathi.local", phone: "9000000012", registerNumber: "DEMO0002", department: "ECE", year: 2, isActive: true, busId: "b1", routeId: "r-pol", stopId: "r-pol-stop-2" },
  { id: "demo-student-3", name: "Arun K", email: "arun.k@demo.bussaathi.local", phone: "9000000013", registerNumber: "DEMO0003", department: "IT", year: 4, isActive: true, busId: "b2", routeId: "r-kin", stopId: "r-kin-stop-2" },
  { id: "demo-student-4", name: "Meena R", email: "meena.r@demo.bussaathi.local", phone: "9000000014", registerNumber: "DEMO0004", department: "CSE", year: 1, isActive: true, busId: "b3", routeId: "r-cbe", stopId: "r-cbe-stop-3" },
  { id: "demo-student-5", name: "Naveen P", email: "naveen.p@demo.bussaathi.local", phone: "9000000015", registerNumber: "DEMO0005", department: "MECH", year: 3, isActive: false, busId: null, routeId: null, stopId: null },
];

const trips: TripRecord[] = BUSES.map((bus, index) => {
  const startedAt = new Date(Date.now() - (index + 1) * 55 * 60_000);
  return {
    id: `demo-trip-${index + 1}`,
    status: bus.active ? "ON_ROUTE" : "COMPLETED",
    direction: index % 2 === 0 ? "PICKUP" : "DROP",
    boardedCount: bus.boarded,
    startedAt: startedAt.toISOString(),
    endedAt: bus.active ? null : new Date(startedAt.getTime() + 42 * 60_000).toISOString(),
    busId: bus.id,
    driverId: driverIdForBus(bus.id),
    routeId: bus.routeId,
  };
});

const nextKey = (prefix: string) => `${prefix}-${nextId++}`;
const getRouteRecord = (id: string) => routes.find((route) => route.id === id);
const getBusRecord = (id: string) => buses.find((bus) => bus.id === id);
const getDriverRecord = (id: string) => drivers.find((driver) => driver.id === id);
const getStudentRecord = (id: string) => students.find((student) => student.id === id);

function toAdminStudent(student: StudentRecord): AdminStudent {
  const bus = student.busId ? getBusRecord(student.busId) : undefined;
  const route = student.routeId ? getRouteRecord(student.routeId) : undefined;
  const stop = route?.stops.find((item) => item.id === student.stopId);
  return {
    ...student,
    assignment: bus && route && stop ? {
      busId: bus.id,
      routeId: route.id,
      stopId: stop.id,
      bus: { id: bus.id, number: bus.number, plate: bus.plate },
      route: { id: route.id, name: route.name },
      stop: { id: stop.id, name: stop.name, sequence: stop.sequence },
    } : null,
  };
}

function toAdminBus(bus: AdminBus): AdminBus {
  const driver = bus.assignedDriverId ? getDriverRecord(bus.assignedDriverId) : undefined;
  const route = bus.assignedRouteId ? getRouteRecord(bus.assignedRouteId) : undefined;
  return {
    ...bus,
    studentCount: students.filter((student) => student.busId === bus.id && student.isActive).length,
    assignedDriver: driver ? { id: driver.id, name: driver.name, email: driver.email, phone: driver.phone } : undefined,
    assignedRoute: route ? { id: route.id, name: route.name } : undefined,
  };
}

function toAdminDriver(driver: AdminDriver): AdminDriver {
  const bus = driver.assignedBusId ? getBusRecord(driver.assignedBusId) : undefined;
  const route = bus?.assignedRouteId ? getRouteRecord(bus.assignedRouteId) : undefined;
  return {
    ...driver,
    assignedBus: bus ? { id: bus.id, number: bus.number, plate: bus.plate, routeId: route?.id, routeName: route?.name } : undefined,
  };
}

function filteredPage<T>(items: T[], page = 1, limit = 50) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const start = (safePage - 1) * safeLimit;
  return { items: items.slice(start, start + safeLimit), total: items.length, page: safePage, limit: safeLimit };
}

function requireRouteStop(routeId: string, stopId: string): ApiStop {
  const stop = getRouteRecord(routeId)?.stops.find((item) => item.id === stopId);
  if (!stop) throw new Error("Choose a stop on the selected route.");
  return stop;
}

export const demoOperationsData = {
  getDashboard(): AdminDashboardMetrics {
    return {
      totalStudents: students.filter((student) => student.isActive).length,
      totalDrivers: drivers.filter((driver) => driver.isActive).length,
      totalBuses: buses.filter((bus) => bus.isActive).length,
      totalRoutes: routes.filter((route) => route.isActive).length,
      activeTrips: trips.filter((trip) => trip.status !== "COMPLETED" && getBusRecord(trip.busId)?.isActive).length,
      pickupRequests: demoStudentData.listPickupRequests().length,
      completedTrips: trips.filter((trip) => trip.status === "COMPLETED").length,
    };
  },

  getTracking(search = "", filter: "all" | "active" | "inactive" = "all"): AdminTrackedVehicle[] {
    const query = search.trim().toLowerCase();
    return BUSES.map((bus) => {
      const state = liveState(bus, Date.now());
      const adminBus = toAdminBus(getBusRecord(bus.id)!);
      const driver = adminBus.assignedDriverId ? toAdminDriver(getDriverRecord(adminBus.assignedDriverId)!) : null;
      const route = getRouteRecord(bus.routeId) ?? null;
      const trip = trips.find((item) => item.busId === bus.id);
      const active = bus.active && adminBus.isActive;
      return {
        bus: {
          id: adminBus.id,
          number: adminBus.number,
          plate: adminBus.plate,
          capacity: adminBus.capacity,
          active,
          students: adminBus.studentCount,
          boarded: bus.boarded,
        },
        driver: driver ? { id: driver.id, name: driver.name, phone: driver.phone } : null,
        route,
        trip: trip ? { id: trip.id, status: active ? state.status : "COMPLETED", direction: trip.direction, startedAt: trip.startedAt } : null,
        liveState: active ? {
          pos: state.pos,
          status: state.status,
          prevIdx: state.prevIdx,
          nextIdx: state.nextIdx,
          distToNextM: state.distToNextM,
          etaMin: state.etaMin,
          lastLocationAt: new Date().toISOString(),
        } : null,
      };
    }).filter((vehicle) => {
      const matchesStatus = filter === "all" || (filter === "active") === vehicle.bus.active;
      const matchesQuery = `${vehicle.bus.number} ${vehicle.bus.plate} ${vehicle.driver?.name ?? ""}`.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  },

  listTrips(params: { status?: string; busId?: string; page?: number; limit?: number } = {}) {
    const items = trips
      .filter((trip) => (!params.status || trip.status === params.status) && (!params.busId || trip.busId === params.busId))
      .map((trip) => {
        const bus = getBusRecord(trip.busId);
        const driver = getDriverRecord(trip.driverId);
        const route = getRouteRecord(trip.routeId);
        if (!bus || !driver || !route) return null;
        return {
          id: trip.id,
          status: trip.status,
          direction: trip.direction,
          boardedCount: trip.boardedCount,
          startedAt: trip.startedAt,
          endedAt: trip.endedAt,
          bus: { number: bus.number },
          driver: { name: driver.name },
          route: { name: route.name },
        };
      })
      .filter((trip): trip is NonNullable<typeof trip> => trip !== null)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const page = filteredPage(items, params.page, params.limit);
    return { items: page.items, total: page.total };
  },

  listStudents(params: { search?: string; department?: string; year?: number; assigned?: boolean; page?: number; limit?: number } = {}) {
    const query = params.search?.trim().toLowerCase() ?? "";
    const matching = students.filter((student) => {
      const matchesQuery = `${student.name} ${student.email} ${student.registerNumber} ${student.department}`.toLowerCase().includes(query);
      return matchesQuery &&
        (!params.department || student.department === params.department) &&
        (params.year === undefined || student.year === params.year) &&
        (params.assigned === undefined || Boolean(student.busId) === params.assigned);
    }).map(toAdminStudent);
    return filteredPage(matching, params.page, params.limit);
  },

  createStudent(input: Omit<StudentRecord, "id" | "isActive" | "busId" | "routeId" | "stopId">): AdminStudent {
    const email = input.email.trim().toLowerCase();
    const registerNumber = input.registerNumber.trim().toUpperCase();
    if (students.some((student) => student.email.toLowerCase() === email || student.registerNumber.toLowerCase() === registerNumber)) {
      throw new Error("A sample student already uses that email or register number.");
    }
    const student: StudentRecord = { ...input, id: nextKey("demo-student"), email, registerNumber, isActive: true, busId: null, routeId: null, stopId: null };
    students = [student, ...students];
    return toAdminStudent(student);
  },

  updateStudent(id: string, changes: Partial<Pick<StudentRecord, "name" | "department" | "year" | "phone" | "isActive">>): AdminStudent {
    const student = getStudentRecord(id);
    if (!student) throw new Error("Sample student was not found.");
    Object.assign(student, changes);
    return toAdminStudent(student);
  },

  assignStudent(id: string, assignment: { busId: string; routeId: string; stopId: string } | { busId: null }) {
    const student = getStudentRecord(id);
    if (!student) throw new Error("Sample student was not found.");
    if (assignment.busId === null) {
      Object.assign(student, { busId: null, routeId: null, stopId: null });
      return toAdminStudent(student);
    }
    const bus = getBusRecord(assignment.busId);
    if (!bus) throw new Error("Choose a valid sample bus.");
    if (!bus.isActive) throw new Error("Choose an active sample bus.");
    if (bus.assignedRouteId && bus.assignedRouteId !== assignment.routeId) throw new Error("Choose the route assigned to this bus.");
    requireRouteStop(assignment.routeId, assignment.stopId);
    const assignedStudents = students.filter((item) => item.busId === bus.id && item.isActive && item.id !== student.id).length;
    if (student.isActive && assignedStudents >= bus.capacity) throw new Error("This bus has reached its sample capacity.");
    Object.assign(student, { busId: bus.id, routeId: assignment.routeId, stopId: assignment.stopId });
    return toAdminStudent(student);
  },

  listDrivers(params: { search?: string; page?: number; limit?: number } = {}) {
    const query = params.search?.trim().toLowerCase() ?? "";
    const matching = drivers
      .filter((driver) => `${driver.name} ${driver.email} ${driver.employeeId ?? ""} ${driver.phone ?? ""}`.toLowerCase().includes(query))
      .map(toAdminDriver);
    return filteredPage(matching, params.page, params.limit);
  },

  createDriver(input: { name: string; email: string; phone: string; employeeId?: string; preferredLanguage?: VoiceLanguage }): AdminDriver {
    const email = input.email.trim().toLowerCase();
    if (drivers.some((driver) => driver.email.toLowerCase() === email || (input.employeeId && driver.employeeId === input.employeeId))) {
      throw new Error("A sample driver already uses that email or employee ID.");
    }
    const driver: AdminDriver = {
      id: nextKey("demo-driver"),
      name: input.name.trim(),
      email,
      phone: input.phone.trim(),
      employeeId: input.employeeId?.trim() || undefined,
      preferredLanguage: input.preferredLanguage ?? "ENGLISH",
      isActive: true,
      isAvailable: true,
    };
    drivers = [driver, ...drivers];
    return toAdminDriver(driver);
  },

  updateDriver(id: string, changes: Partial<Pick<AdminDriver, "name" | "phone" | "preferredLanguage" | "isAvailable" | "isActive">>): AdminDriver {
    const driver = getDriverRecord(id);
    if (!driver) throw new Error("Sample driver was not found.");
    Object.assign(driver, changes);
    return toAdminDriver(driver);
  },

  listBuses(params: { search?: string; page?: number; limit?: number } = {}) {
    const query = params.search?.trim().toLowerCase() ?? "";
    const matching = buses
      .filter((bus) => `${bus.number} ${bus.plate}`.toLowerCase().includes(query))
      .map(toAdminBus);
    return filteredPage(matching, params.page, params.limit);
  },

  createBus(input: { number: string; plate: string; capacity: number; assignedDriverId?: string | null; assignedRouteId?: string | null }): AdminBus {
    const number = input.number.trim().toUpperCase();
    const plate = input.plate.trim().toUpperCase();
    if (buses.some((bus) => bus.number.toLowerCase() === number.toLowerCase() || bus.plate.toLowerCase() === plate.toLowerCase())) {
      throw new Error("A sample bus already uses that number or plate.");
    }
    if (!Number.isInteger(input.capacity) || input.capacity < 1) throw new Error("Capacity must be a positive whole number.");
    if (input.assignedDriverId && !getDriverRecord(input.assignedDriverId)) throw new Error("Choose a valid sample driver.");
    if (input.assignedDriverId && !getDriverRecord(input.assignedDriverId)?.isActive) throw new Error("Choose an active sample driver.");
    if (input.assignedRouteId && !getRouteRecord(input.assignedRouteId)) throw new Error("Choose a valid sample route.");
    const bus: AdminBus = {
      id: nextKey("demo-bus"),
      number,
      plate,
      capacity: input.capacity,
      assignedDriverId: input.assignedDriverId ?? undefined,
      assignedRouteId: input.assignedRouteId ?? undefined,
      isActive: true,
      studentCount: 0,
    };
    if (bus.assignedDriverId) {
      const driver = getDriverRecord(bus.assignedDriverId);
      if (driver?.assignedBusId) {
        const previous = getBusRecord(driver.assignedBusId);
        if (previous) previous.assignedDriverId = undefined;
      }
      if (driver) driver.assignedBusId = bus.id;
    }
    buses = [bus, ...buses];
    return toAdminBus(bus);
  },

  updateBus(
    id: string,
    changes: Partial<Pick<AdminBus, "number" | "plate" | "capacity" | "isActive">> & {
      assignedDriverId?: string | null;
      assignedRouteId?: string | null;
    },
  ): AdminBus {
    const bus = getBusRecord(id);
    if (!bus) throw new Error("Sample bus was not found.");
    if (changes.capacity !== undefined && (!Number.isInteger(changes.capacity) || changes.capacity < 1)) {
      throw new Error("Capacity must be a positive whole number.");
    }
    const activeStudents = students.filter((student) => student.busId === id && student.isActive).length;
    if (changes.capacity !== undefined && changes.capacity < activeStudents) {
      throw new Error("Capacity cannot be lower than the active students assigned to this bus.");
    }
    if (changes.number && buses.some((item) => item.id !== id && item.number.toLowerCase() === changes.number?.trim().toLowerCase())) {
      throw new Error("Another sample bus already uses that number.");
    }
    if (changes.plate && buses.some((item) => item.id !== id && item.plate.toLowerCase() === changes.plate?.trim().toLowerCase())) {
      throw new Error("Another sample bus already uses that plate.");
    }
    if (changes.assignedDriverId) {
      const driver = getDriverRecord(changes.assignedDriverId);
      if (!driver) throw new Error("Choose a valid sample driver.");
      if (!driver.isActive) throw new Error("Choose an active sample driver.");
      if (driver.assignedBusId && driver.assignedBusId !== id) {
        const previous = getBusRecord(driver.assignedBusId);
        if (previous) previous.assignedDriverId = undefined;
      }
    }
    if (changes.assignedRouteId && !getRouteRecord(changes.assignedRouteId)) throw new Error("Choose a valid sample route.");
    if (changes.assignedRouteId !== undefined && changes.assignedRouteId !== bus.assignedRouteId && students.some((student) => student.busId === id && student.isActive)) {
      throw new Error("Reassign students before changing this bus route.");
    }
    if (changes.assignedDriverId !== undefined && bus.assignedDriverId && bus.assignedDriverId !== changes.assignedDriverId) {
      const previousDriver = getDriverRecord(bus.assignedDriverId);
      if (previousDriver) previousDriver.assignedBusId = undefined;
    }
    Object.assign(bus, {
      ...changes,
      ...(changes.number ? { number: changes.number.trim().toUpperCase() } : {}),
      ...(changes.plate ? { plate: changes.plate.trim().toUpperCase() } : {}),
    });
    if (bus.assignedDriverId) {
      const driver = getDriverRecord(bus.assignedDriverId);
      if (driver) driver.assignedBusId = bus.id;
    }
    return toAdminBus(bus);
  },

  listRoutes(): ApiRoute[] {
    return routes.map((route) => ({
      ...route,
      stops: [...route.stops].sort((a, b) => a.sequence - b.sequence),
      busCount: buses.filter((bus) => bus.assignedRouteId === route.id).length,
      studentCount: students.filter((student) => student.routeId === route.id && student.isActive).length,
    }));
  },

  createRoute(input: { name: string; description?: string }): ApiRoute {
    const name = input.name.trim();
    if (!name) throw new Error("Route name is required.");
    if (routes.some((route) => route.name.toLowerCase() === name.toLowerCase())) throw new Error("A sample route already has that name.");
    const route: ApiRoute = { id: nextKey("demo-route"), name, description: input.description, isActive: true, stops: [] };
    routes = [...routes, route];
    return route;
  },

  deleteRoute(id: string) {
    if (buses.some((bus) => bus.assignedRouteId === id) || students.some((student) => student.routeId === id)) {
      throw new Error("Reassign buses and students before deleting this route.");
    }
    const previousLength = routes.length;
    routes = routes.filter((route) => route.id !== id);
    if (routes.length === previousLength) throw new Error("Sample route was not found.");
    return { ok: true };
  },

  addStop(routeId: string, input: { name: string; latitude: number; longitude: number; sequence?: number }): ApiStop {
    const route = getRouteRecord(routeId);
    if (!route) throw new Error("Sample route was not found.");
    if (!input.name.trim()) throw new Error("Stop name is required.");
    if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90 || !Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
      throw new Error("Enter valid latitude and longitude coordinates.");
    }
    const sequence = Math.max(1, Math.min(route.stops.length + 1, Math.floor(input.sequence ?? route.stops.length + 1)));
    const stop: ApiStop = {
      id: nextKey(`${routeId}-stop`),
      routeId,
      name: input.name.trim(),
      sequence,
      latitude: input.latitude,
      longitude: input.longitude,
      lat: input.latitude,
      lng: input.longitude,
    };
    route.stops.splice(sequence - 1, 0, stop);
    route.stops.forEach((item, index) => { item.sequence = index + 1; });
    return stop;
  },

  updateStop(id: string, changes: { name?: string; latitude?: number; longitude?: number; sequence?: number }): ApiStop {
    const route = routes.find((item) => item.stops.some((stop) => stop.id === id));
    const stop = route?.stops.find((item) => item.id === id);
    if (!route || !stop) throw new Error("Sample route stop was not found.");
    if (changes.name !== undefined && !changes.name.trim()) throw new Error("Stop name is required.");
    if (changes.latitude !== undefined && (!Number.isFinite(changes.latitude) || changes.latitude < -90 || changes.latitude > 90)) throw new Error("Enter a valid latitude.");
    if (changes.longitude !== undefined && (!Number.isFinite(changes.longitude) || changes.longitude < -180 || changes.longitude > 180)) throw new Error("Enter a valid longitude.");
    if (changes.sequence !== undefined) {
      const nextSequence = Math.max(1, Math.min(route.stops.length, Math.floor(changes.sequence)));
      const fromIndex = route.stops.findIndex((item) => item.id === id);
      const [moved] = route.stops.splice(fromIndex, 1);
      if (moved) route.stops.splice(nextSequence - 1, 0, moved);
      route.stops.forEach((item, index) => { item.sequence = index + 1; });
    }
    Object.assign(stop, changes);
    if (changes.latitude !== undefined) stop.lat = changes.latitude;
    if (changes.longitude !== undefined) stop.lng = changes.longitude;
    return stop;
  },

  deleteStop(id: string) {
    const route = routes.find((item) => item.stops.some((stop) => stop.id === id));
    if (!route) throw new Error("Sample route stop was not found.");
    if (students.some((student) => student.stopId === id)) throw new Error("Reassign students using this stop before deleting it.");
    route.stops = route.stops.filter((stop) => stop.id !== id);
    route.stops.forEach((stop, index) => { stop.sequence = index + 1; });
    return { ok: true };
  },

  getOverviewReport(from?: string, to?: string): OverviewReport {
    const items = trips.filter((trip) => {
      const date = trip.startedAt.slice(0, 10);
      return (!from || date >= from) && (!to || date <= to);
    });
    const completed = items.filter((trip) => trip.status === "COMPLETED");
    const requests = demoStudentData.listPickupRequests();
    const tripsByDay = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      const day = date.toISOString().slice(0, 10);
      const daily = items.filter((trip) => trip.startedAt.slice(0, 10) === day);
      return { date: day, total: daily.length, completed: daily.filter((trip) => trip.status === "COMPLETED").length };
    });
    return {
      summary: {
        totalTrips: items.length,
        completedTrips: completed.length,
        completionRatePct: items.length ? Math.round((completed.length / items.length) * 100) : 0,
        totalPickupRequests: requests.length,
        acceptedPickupRequests: requests.filter((request) => ["ACCEPTED", "COMPLETED"].includes(request.status)).length,
        avgTripDurationMin: completed.length ? Math.round(completed.reduce((sum) => sum + 42, 0) / completed.length) : 0,
      },
      tripsByDay,
      requestsByStatus: ["PENDING", "ACCEPTED", "REJECTED", "COMPLETED", "CANCELLED"].map((status) => ({
        status,
        count: requests.filter((request) => request.status === status).length,
      })),
      busUtilization: buses.map((bus) => {
        const assignedStudents = students.filter((student) => student.busId === bus.id && student.isActive).length;
        return {
          busNumber: bus.number,
          capacity: bus.capacity,
          assignedStudents,
          utilizationPct: bus.capacity ? Math.min(100, Math.round((assignedStudents / bus.capacity) * 100)) : 0,
        };
      }),
    };
  },

  getStudentsReport(): StudentsReport {
    const activeStudents = students.filter((student) => student.isActive);
    const grouped = <T extends string | number>(values: T[]) => {
      const counts = new Map<T, number>();
      values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
      return Array.from(counts, ([key, count]) => ({ key, count }));
    };
    return {
      total: activeStudents.length,
      assigned: activeStudents.filter((student) => student.busId !== null).length,
      unassigned: activeStudents.filter((student) => student.busId === null).length,
      byDepartment: grouped(activeStudents.map((student) => student.department)).map(({ key, count }) => ({ department: key, count })),
      byYear: grouped(activeStudents.map((student) => student.year)).map(({ key, count }) => ({ year: key, count })).sort((a, b) => a.year - b.year),
      byRoute: grouped(activeStudents.map((student) => student.routeId ? getRouteRecord(student.routeId)?.name ?? "Unknown" : "Unassigned")).map(({ key, count }) => ({ routeName: key, count })),
    };
  },
};
