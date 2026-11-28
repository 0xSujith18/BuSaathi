import type { Prisma, Trip, TripDirection, TripStatus, VoiceLanguage } from "@prisma/client";
import { getEnv } from "../../config/env";
import { prisma } from "../../config/prisma";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/utils/errors";
import { appEvents } from "../../shared/utils/events";
import type { PaginatedResult } from "../../shared/utils/pagination";
import { busesService } from "../buses/buses.service";
import { notificationsService } from "../notifications/notifications.service";
import { mapStop, routesService, type StopDto } from "../routes/routes.service";

export interface TripWithRelations extends Trip {
  bus: {
    id: string;
    number: string;
    plate: string;
    capacity: number;
    studentCount: number;
  };
  driver: {
    id: string;
    name: string;
    phone?: string;
    preferredLanguage: VoiceLanguage;
  };
  route: {
    id: string;
    name: string;
    stops: StopDto[];
  };
}

export const tripInclude = {
  bus: {
    select: {
      id: true,
      number: true,
      plate: true,
      capacity: true,
      _count: { select: { studentAssignments: true } },
    },
  },
  driver: {
    select: {
      id: true,
      name: true,
      phone: true,
      driverProfile: { select: { preferredLanguage: true } },
    },
  },
  route: {
    select: {
      id: true,
      name: true,
      stops: { orderBy: { sequence: "asc" } },
    },
  },
} satisfies Prisma.TripInclude;

type TripPayload = Prisma.TripGetPayload<{ include: typeof tripInclude }>;

export function mapTripWithRelations(t: TripPayload): TripWithRelations {
  return {
    ...t,
    bus: {
      id: t.bus.id,
      number: t.bus.number,
      plate: t.bus.plate,
      capacity: t.bus.capacity,
      studentCount: t.bus._count.studentAssignments,
    },
    driver: {
      id: t.driver.id,
      name: t.driver.name,
      phone: t.driver.phone ?? undefined,
      preferredLanguage: t.driver.driverProfile?.preferredLanguage ?? "ENGLISH",
    },
    route: {
      id: t.route.id,
      name: t.route.name,
      stops: t.route.stops.map(mapStop),
    },
  };
}

export function effectiveTripStatus(trip: TripWithRelations, now = new Date()): TripStatus {
  if (trip.status === "COMPLETED" || trip.status === "NOT_STARTED") {
    return trip.status;
  }
  const staleMs = getEnv().LOCATION_STALE_SECONDS * 1000;
  const referenceTime = trip.lastLocationAt ?? trip.startedAt;
  if (now.getTime() - referenceTime.getTime() > staleMs) {
    return "LOCATION_UNAVAILABLE";
  }
  return trip.status;
}

export const tripsService = {
  async findTripById(id: string): Promise<TripWithRelations | null> {
    const row = await prisma.trip.findUnique({ where: { id }, include: tripInclude });
    return row ? mapTripWithRelations(row) : null;
  },

  async findActiveTripByBusId(busId: string): Promise<TripWithRelations | null> {
    const row = await prisma.trip.findFirst({
      where: { busId, status: { not: "COMPLETED" } },
      include: tripInclude,
      orderBy: { startedAt: "desc" },
    });
    return row ? mapTripWithRelations(row) : null;
  },

  async findActiveTripByDriverId(driverId: string): Promise<TripWithRelations | null> {
    const row = await prisma.trip.findFirst({
      where: { driverId, status: { not: "COMPLETED" } },
      include: tripInclude,
      orderBy: { startedAt: "desc" },
    });
    return row ? mapTripWithRelations(row) : null;
  },

  async listActiveTrips(): Promise<TripWithRelations[]> {
    const rows = await prisma.trip.findMany({
      where: { status: { not: "COMPLETED" } },
      include: tripInclude,
      orderBy: { startedAt: "desc" },
    });
    return rows.map(mapTripWithRelations);
  },

  async startTrip(driverId: string, direction: TripDirection): Promise<TripWithRelations> {
    const bus = await busesService.findBusByDriverId(driverId);
    if (!bus) {
      throw new BadRequestError("No bus is assigned to your account.");
    }
    if (!bus.isActive) {
      throw new BadRequestError("Assigned bus is inactive. Contact the transport office.");
    }
    if (!bus.assignedRouteId) {
      throw new BadRequestError("No route is assigned to your bus.");
    }

    const route = await routesService.findRouteById(bus.assignedRouteId);
    if (!route || !route.isActive) {
      throw new BadRequestError("Assigned route is inactive or unavailable.");
    }
    if (route.stops.length === 0) {
      throw new BadRequestError("Assigned route has no stops configured.");
    }

    const existingBusTrip = await this.findActiveTripByBusId(bus.id);
    if (existingBusTrip) {
      throw new ConflictError("An active trip is already running for this bus.");
    }
    const existingDriverTrip = await this.findActiveTripByDriverId(driverId);
    if (existingDriverTrip) {
      throw new ConflictError("You already have an active trip in progress.");
    }

    const row = await prisma.trip.create({
      data: {
        busId: bus.id,
        driverId,
        routeId: route.id,
        status: "ON_ROUTE",
        direction,
        currentStopIndex: 0,
        nextStopIndex: route.stops.length > 1 ? 1 : 0,
      },
      include: tripInclude,
    });
    const created = mapTripWithRelations(row);

    appEvents.emit("trip:started", created);
    await notificationsService.notifyTripStarted(created);
    return created;
  },

  async updateTripStopState(
    driverId: string,
    tripId: string,
    input: {
      boardedCount?: number;
      status?: "ON_ROUTE" | "APPROACHING_STOP" | "DELAYED";
      currentStopIndex?: number;
    },
  ): Promise<TripWithRelations> {
    const trip = await this.findTripById(tripId);
    if (!trip) throw new NotFoundError("Trip not found.");
    if (trip.driverId !== driverId) {
      throw new ForbiddenError("You can only update your own active trip.");
    }
    if (trip.status === "COMPLETED") {
      throw new ConflictError("Cannot update a completed trip.");
    }
    if (input.currentStopIndex !== undefined && input.currentStopIndex >= trip.route.stops.length) {
      throw new BadRequestError("Stop index exceeds route stops.");
    }
    if (input.boardedCount !== undefined && input.boardedCount > trip.bus.capacity) {
      throw new BadRequestError(`Boarded count cannot exceed bus capacity (${trip.bus.capacity}).`);
    }

    const row = await prisma.trip.update({
      where: { id: tripId },
      data: {
        ...(input.boardedCount !== undefined ? { boardedCount: input.boardedCount } : {}),
        ...(input.status !== undefined ? { status: input.status, previousActiveStatus: null } : {}),
        ...(input.currentStopIndex !== undefined
          ? { currentStopIndex: input.currentStopIndex }
          : {}),
      },
      include: tripInclude,
    });
    const updated = mapTripWithRelations(row);

    if (input.status && input.status !== trip.status) {
      appEvents.emit("trip:status", updated);
    }
    return updated;
  },

  async completeTrip(driverId: string, tripId: string): Promise<TripWithRelations> {
    const trip = await this.findTripById(tripId);
    if (!trip) throw new NotFoundError("Trip not found.");
    if (trip.driverId !== driverId) {
      throw new ForbiddenError("You can only complete your own active trip.");
    }
    if (trip.status === "COMPLETED") {
      throw new ConflictError("Trip is already completed.");
    }

    const row = await prisma.trip.update({
      where: { id: tripId },
      data: {
        status: "COMPLETED",
        previousActiveStatus: null,
        endedAt: new Date(),
      },
      include: tripInclude,
    });
    const completed = mapTripWithRelations(row);

    appEvents.emit("trip:completed", completed);
    appEvents.emit("trip:status", completed);
    return completed;
  },

  async getDriverActiveTrip(driverId: string): Promise<TripWithRelations | null> {
    const trip = await this.findActiveTripByDriverId(driverId);
    if (!trip) return null;
    return { ...trip, status: effectiveTripStatus(trip) };
  },

  async listDriverHistory(
    driverId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<TripWithRelations>> {
    const where: Prisma.TripWhereInput = { driverId };
    const [total, rows] = await prisma.$transaction([
      prisma.trip.count({ where }),
      prisma.trip.findMany({
        where,
        include: tripInclude,
        orderBy: { startedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { items: rows.map(mapTripWithRelations), total, page, limit };
  },

  async listAdminTrips(filter: {
    status?: TripStatus;
    busId?: string;
    from?: Date;
    to?: Date;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<TripWithRelations>> {
    const where: Prisma.TripWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.busId ? { busId: filter.busId } : {}),
      ...(filter.from || filter.to
        ? {
            startedAt: {
              ...(filter.from ? { gte: filter.from } : {}),
              ...(filter.to ? { lte: filter.to } : {}),
            },
          }
        : {}),
    };

    const [total, rows] = await prisma.$transaction([
      prisma.trip.count({ where }),
      prisma.trip.findMany({
        where,
        include: tripInclude,
        orderBy: { startedAt: "desc" },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
    ]);
    return { items: rows.map(mapTripWithRelations), total, page: filter.page, limit: filter.limit };
  },
};
