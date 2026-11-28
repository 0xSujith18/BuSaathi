import type { LocationPing, TripDirection, TripStatus } from "@prisma/client";
import { getEnv } from "../../config/env";
import { prisma } from "../../config/prisma";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/utils/errors";
import { appEvents } from "../../shared/utils/events";
import { busesService } from "../buses/buses.service";
import { notificationsService } from "../notifications/notifications.service";
import { geofenceService } from "../pickup-requests/geofence.service";
import { routesService, type StopDto } from "../routes/routes.service";
import { studentsService } from "../students/students.service";
import {
  effectiveTripStatus,
  mapTripWithRelations,
  tripInclude,
  tripsService,
  type TripWithRelations,
} from "../trips/trips.service";
import { calculateEta, estimateEtaToTargetStop } from "./eta.service";

export interface StudentTrackingResponse {
  assigned: boolean;
  bus: {
    id: string;
    number: string;
    plate: string;
    capacity: number;
  } | null;
  driver: {
    id: string;
    name: string;
    phone?: string;
  } | null;
  route: {
    id: string;
    name: string;
    stops: StopDto[];
  } | null;
  myStop: (StopDto & { stopIndex: number }) | null;
  trip: {
    id: string;
    status: TripStatus;
    direction: TripDirection;
    boardedCount: number;
    startedAt: Date;
  } | null;
  liveState: {
    pos: { lat: number; lng: number } | null;
    status: TripStatus;
    prevIdx: number;
    nextIdx: number;
    distToNextM: number | null;
    etaMin: number | null;
    etaToMyStopMin: number | null;
    away: number | null;
    lastLocationAt: Date | null;
    accuracyM: number | null;
  } | null;
}

export interface AdminTrackedVehicle {
  bus: {
    id: string;
    number: string;
    plate: string;
    capacity: number;
    active: boolean;
    students: number;
    boarded: number;
  };
  driver: {
    id: string;
    name: string;
    phone?: string;
  } | null;
  route: {
    id: string;
    name: string;
    stops: StopDto[];
  } | null;
  trip: {
    id: string;
    status: TripStatus;
    direction: TripDirection;
    startedAt: Date;
  } | null;
  liveState: {
    pos: { lat: number; lng: number } | null;
    status: TripStatus;
    prevIdx: number;
    nextIdx: number;
    distToNextM: number | null;
    etaMin: number | null;
    lastLocationAt: Date | null;
  } | null;
}

export const trackingService = {
  async submitLocationUpdate(
    driverId: string,
    tripId: string,
    input: { latitude: number; longitude: number; accuracy: number; timestamp?: string },
  ): Promise<{ trip: TripWithRelations; ping: LocationPing }> {
    const env = getEnv();
    const trip = await tripsService.findTripById(tripId);
    if (!trip) throw new NotFoundError("Trip not found.");
    if (trip.driverId !== driverId) {
      throw new ForbiddenError("You can only publish location for your own active trip.");
    }
    if (trip.status === "COMPLETED") {
      throw new ConflictError("Cannot submit location updates for a completed trip.");
    }
    if (input.accuracy > env.LOCATION_MAX_ACCURACY_M) {
      throw new BadRequestError(
        `GPS accuracy (${Math.round(input.accuracy)}m) exceeds the maximum allowed ${env.LOCATION_MAX_ACCURACY_M}m.`,
      );
    }

    const recordedAt = input.timestamp ? new Date(input.timestamp) : new Date();
    if (Number.isNaN(recordedAt.getTime())) {
      throw new BadRequestError("Invalid GPS timestamp.");
    }

    // Preserve newer snapshot if an older out-of-order GPS packet arrives
    if (trip.lastLocationAt && recordedAt < trip.lastLocationAt) {
      const ping = await prisma.locationPing.create({
        data: {
          tripId: trip.id,
          latitude: input.latitude,
          longitude: input.longitude,
          accuracyM: input.accuracy,
          recordedAt,
        },
      });
      return { trip, ping };
    }

    const previousPosition =
      trip.latestLatitude !== null && trip.latestLongitude !== null && trip.lastLocationAt
        ? {
            lat: trip.latestLatitude,
            lng: trip.latestLongitude,
            recordedAt: trip.lastLocationAt,
          }
        : null;

    const eta = calculateEta({
      position: { lat: input.latitude, lng: input.longitude },
      recordedAt,
      stops: trip.route.stops,
      previousPosition,
      previousStopIndex: trip.currentStopIndex,
      previousSpeedMps: trip.estimatedSpeedMps,
    });

    const preserveDelayed =
      trip.status === "DELAYED" ||
      (trip.status === "LOCATION_UNAVAILABLE" && trip.previousActiveStatus === "DELAYED");

    const nextStatus: TripStatus = preserveDelayed
      ? "DELAYED"
      : eta.distToNextM <= env.AI_TRIGGER_DISTANCE_M
        ? "APPROACHING_STOP"
        : "ON_ROUTE";

    const result = await prisma.$transaction(async (tx) => {
      const ping = await tx.locationPing.create({
        data: {
          tripId: trip.id,
          latitude: input.latitude,
          longitude: input.longitude,
          accuracyM: input.accuracy,
          recordedAt,
        },
      });

      const updated = await tx.trip.update({
        where: { id: trip.id },
        data: {
          latestLatitude: input.latitude,
          latestLongitude: input.longitude,
          latestAccuracyM: input.accuracy,
          lastLocationAt: recordedAt,
          status: nextStatus,
          previousActiveStatus: null,
          currentStopIndex: eta.prevIdx,
          nextStopIndex: eta.nextIdx,
          distToNextM: eta.distToNextM,
          etaMin: eta.etaMin,
          estimatedSpeedMps: eta.estimatedSpeedMps,
        },
        include: tripInclude,
      });

      return { trip: mapTripWithRelations(updated), ping };
    });

    appEvents.emit("trip:location", result.trip);
    if (trip.status !== result.trip.status) {
      appEvents.emit("trip:status", result.trip);
    }

    await geofenceService.evaluateTripLocation(result.trip);
    await notificationsService.evaluateStudentStopAlerts(result.trip);

    return result;
  },

  async getStudentTracking(studentId: string): Promise<StudentTrackingResponse> {
    const student = await studentsService.findStudentById(studentId);
    if (!student) throw new NotFoundError("Student account not found.");

    if (!student.assignment) {
      return {
        assigned: false,
        bus: null,
        driver: null,
        route: null,
        myStop: null,
        trip: null,
        liveState: null,
      };
    }

    const bus = await busesService.findBusById(student.assignment.busId);
    const route = await routesService.findRouteById(student.assignment.routeId);
    if (!bus || !route) {
      return {
        assigned: false,
        bus: null,
        driver: null,
        route: null,
        myStop: null,
        trip: null,
        liveState: null,
      };
    }

    const stopIndex = route.stops.findIndex((s) => s.id === student.assignment!.stopId);
    const stopObj = stopIndex >= 0 ? route.stops[stopIndex] : null;
    const myStop = stopObj ? { ...stopObj, stopIndex } : null;

    const activeTrip = await tripsService.findActiveTripByBusId(bus.id);
    if (!activeTrip) {
      return {
        assigned: true,
        bus: {
          id: bus.id,
          number: bus.number,
          plate: bus.plate,
          capacity: bus.capacity,
        },
        driver: bus.assignedDriver
          ? {
              id: bus.assignedDriver.id,
              name: bus.assignedDriver.name,
              phone: bus.assignedDriver.phone,
            }
          : null,
        route: { id: route.id, name: route.name, stops: route.stops },
        myStop,
        trip: null,
        liveState: null,
      };
    }

    const status = effectiveTripStatus(activeTrip);
    const prevIdx = activeTrip.currentStopIndex;
    const nextIdx =
      activeTrip.nextStopIndex ?? Math.min(prevIdx + 1, Math.max(0, route.stops.length - 1));
    const hasCoords = activeTrip.latestLatitude !== null && activeTrip.latestLongitude !== null;
    const pos = hasCoords
      ? { lat: activeTrip.latestLatitude!, lng: activeTrip.latestLongitude! }
      : null;

    const away = myStop ? myStop.stopIndex - nextIdx + 1 : null;
    const etaToMyStopMin =
      pos && myStop && away !== null && away > 0
        ? estimateEtaToTargetStop(
            pos,
            route.stops,
            nextIdx,
            myStop.stopIndex,
            activeTrip.estimatedSpeedMps ?? 8.33,
          )
        : null;

    return {
      assigned: true,
      bus: {
        id: bus.id,
        number: bus.number,
        plate: bus.plate,
        capacity: bus.capacity,
      },
      driver: {
        id: activeTrip.driver.id,
        name: activeTrip.driver.name,
        phone: activeTrip.driver.phone,
      },
      route: { id: route.id, name: route.name, stops: route.stops },
      myStop,
      trip: {
        id: activeTrip.id,
        status,
        direction: activeTrip.direction,
        boardedCount: activeTrip.boardedCount,
        startedAt: activeTrip.startedAt,
      },
      liveState: {
        pos,
        status,
        prevIdx,
        nextIdx,
        distToNextM: activeTrip.distToNextM !== null ? Math.round(activeTrip.distToNextM) : null,
        etaMin: activeTrip.etaMin,
        etaToMyStopMin,
        away,
        lastLocationAt: activeTrip.lastLocationAt,
        accuracyM: activeTrip.latestAccuracyM,
      },
    };
  },

  async getAdminFleetTracking(query: {
    search?: string;
    filter?: "all" | "active" | "inactive";
  }): Promise<AdminTrackedVehicle[]> {
    const [busesResult, routes, activeTrips] = await Promise.all([
      busesService.listBuses({ page: 1, limit: 100 }),
      routesService.listRoutes(),
      tripsService.listActiveTrips(),
    ]);

    const routeMap = new Map(routes.map((r) => [r.id, r]));
    const tripByBusId = new Map(activeTrips.map((t) => [t.busId, t]));
    const now = new Date();

    const vehicles: AdminTrackedVehicle[] = busesResult.items.map((bus) => {
      const activeTrip = tripByBusId.get(bus.id);
      const route =
        (activeTrip ? activeTrip.route : null) ??
        (bus.assignedRouteId ? (routeMap.get(bus.assignedRouteId) ?? null) : null);
      const status = activeTrip ? effectiveTripStatus(activeTrip, now) : "NOT_STARTED";
      const hasCoords =
        activeTrip && activeTrip.latestLatitude !== null && activeTrip.latestLongitude !== null;

      return {
        bus: {
          id: bus.id,
          number: bus.number,
          plate: bus.plate,
          capacity: bus.capacity,
          active: Boolean(activeTrip),
          students: bus.studentCount,
          boarded: activeTrip?.boardedCount ?? 0,
        },
        driver: activeTrip
          ? {
              id: activeTrip.driver.id,
              name: activeTrip.driver.name,
              phone: activeTrip.driver.phone,
            }
          : bus.assignedDriver
            ? {
                id: bus.assignedDriver.id,
                name: bus.assignedDriver.name,
                phone: bus.assignedDriver.phone,
              }
            : null,
        route: route ? { id: route.id, name: route.name, stops: route.stops } : null,
        trip: activeTrip
          ? {
              id: activeTrip.id,
              status,
              direction: activeTrip.direction,
              startedAt: activeTrip.startedAt,
            }
          : null,
        liveState: activeTrip
          ? {
              pos: hasCoords
                ? { lat: activeTrip.latestLatitude!, lng: activeTrip.latestLongitude! }
                : null,
              status,
              prevIdx: activeTrip.currentStopIndex,
              nextIdx:
                activeTrip.nextStopIndex ??
                Math.min(
                  activeTrip.currentStopIndex + 1,
                  Math.max(0, (route?.stops.length ?? 1) - 1),
                ),
              distToNextM:
                activeTrip.distToNextM !== null ? Math.round(activeTrip.distToNextM) : null,
              etaMin: activeTrip.etaMin,
              lastLocationAt: activeTrip.lastLocationAt,
            }
          : null,
      };
    });

    const search = query.search?.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (query.filter === "active" && !v.bus.active) return false;
      if (query.filter === "inactive" && v.bus.active) return false;
      if (search) {
        const hay = `${v.bus.number} ${v.bus.plate} ${v.driver?.name ?? ""}`.toLowerCase();
        return hay.includes(search);
      }
      return true;
    });
  },

  async getAdminTrackedVehicle(busId: string): Promise<AdminTrackedVehicle> {
    const vehicles = await this.getAdminFleetTracking({ filter: "all" });
    const found = vehicles.find((v) => v.bus.id === busId);
    if (!found) throw new NotFoundError("Bus not found.");
    return found;
  },
};
