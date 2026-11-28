import type { Prisma, Stop } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { ConflictError, NotFoundError } from "../../shared/utils/errors";

export interface StopDto extends Stop {
  lat: number;
  lng: number;
}

export interface RouteDto {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  stops: StopDto[];
  busCount?: number;
  studentCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export function mapStop(stop: Stop): StopDto {
  return {
    ...stop,
    lat: stop.latitude,
    lng: stop.longitude,
  };
}

const routeInclude = {
  stops: { orderBy: { sequence: "asc" } },
  _count: { select: { buses: true, studentAssignments: true } },
} satisfies Prisma.RouteInclude;

type RouteWithStops = Prisma.RouteGetPayload<{ include: typeof routeInclude }>;

function mapRoute(r: RouteWithStops): RouteDto {
  return {
    id: r.id,
    name: r.name,
    description: r.description ?? undefined,
    isActive: r.isActive,
    stops: r.stops.map(mapStop),
    busCount: r._count.buses,
    studentCount: r._count.studentAssignments,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export const routesService = {
  async listRoutes(onlyActive?: boolean): Promise<RouteDto[]> {
    const rows = await prisma.route.findMany({
      where: onlyActive !== undefined ? { isActive: onlyActive } : undefined,
      include: routeInclude,
      orderBy: { name: "asc" },
    });
    return rows.map(mapRoute);
  },

  async findRouteById(id: string): Promise<RouteDto | null> {
    const row = await prisma.route.findUnique({
      where: { id },
      include: routeInclude,
    });
    return row ? mapRoute(row) : null;
  },

  async getRoute(id: string): Promise<RouteDto> {
    const route = await this.findRouteById(id);
    if (!route) throw new NotFoundError("Route not found.");
    return route;
  },

  async createRoute(input: {
    name: string;
    description?: string;
    isActive?: boolean;
    stops?: { name: string; latitude: number; longitude: number; sequence?: number }[];
  }): Promise<RouteDto> {
    const created = await prisma.route.create({
      data: {
        name: input.name.trim(),
        description: input.description?.trim() ?? null,
        isActive: input.isActive ?? true,
        stops: input.stops?.length
          ? {
              create: input.stops.map((s, idx) => ({
                name: s.name.trim(),
                latitude: s.latitude,
                longitude: s.longitude,
                sequence: s.sequence ?? idx + 1,
              })),
            }
          : undefined,
      },
      include: routeInclude,
    });
    return mapRoute(created);
  },

  async updateRoute(
    id: string,
    input: Partial<{ name: string; description: string | null; isActive: boolean }>,
  ): Promise<RouteDto> {
    const existing = await prisma.route.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Route not found.");

    const updated = await prisma.route.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description === null ? null : input.description.trim() }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: routeInclude,
    });
    return mapRoute(updated);
  },

  async deleteRoute(id: string): Promise<void> {
    const route = await prisma.route.findUnique({ where: { id } });
    if (!route) throw new NotFoundError("Route not found.");

    const [busCount, studentCount, tripCount] = await prisma.$transaction([
      prisma.bus.count({ where: { assignedRouteId: id } }),
      prisma.studentAssignment.count({ where: { routeId: id } }),
      prisma.trip.count({ where: { routeId: id } }),
    ]);

    if (busCount > 0 || studentCount > 0 || tripCount > 0) {
      throw new ConflictError(
        "Cannot delete route referenced by buses, students, or trips. Deactivate the route instead.",
      );
    }

    await prisma.route.deleteMany({ where: { id } });
  },

  async addStop(
    routeId: string,
    input: { name: string; latitude: number; longitude: number; sequence?: number },
  ): Promise<StopDto> {
    const route = await prisma.route.findUnique({ where: { id: routeId } });
    if (!route) throw new NotFoundError("Route not found.");

    const stop = await prisma.$transaction(async (tx) => {
      const existingStops = await tx.stop.findMany({
        where: { routeId },
        orderBy: { sequence: "asc" },
      });

      const targetSeq = Math.min(
        Math.max(1, input.sequence ?? existingStops.length + 1),
        existingStops.length + 1,
      );

      // Shift stops at or after targetSeq using temporary high offset to avoid unique constraint collision
      const toShift = existingStops.filter((s) => s.sequence >= targetSeq);
      for (const s of toShift) {
        await tx.stop.update({
          where: { id: s.id },
          data: { sequence: s.sequence + 10_000 },
        });
      }

      const created = await tx.stop.create({
        data: {
          routeId,
          name: input.name.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          sequence: targetSeq,
        },
      });

      for (const s of toShift) {
        await tx.stop.update({
          where: { id: s.id },
          data: { sequence: s.sequence + 1 },
        });
      }

      return created;
    });

    return mapStop(stop);
  },

  async updateStop(
    id: string,
    input: Partial<{ name: string; latitude: number; longitude: number; sequence: number }>,
  ): Promise<StopDto> {
    const target = await prisma.stop.findUnique({ where: { id } });
    if (!target) throw new NotFoundError("Stop not found.");

    const updated = await prisma.$transaction(async (tx) => {
      if (input.sequence !== undefined && input.sequence !== target.sequence) {
        const stops = await tx.stop.findMany({
          where: { routeId: target.routeId },
          orderBy: { sequence: "asc" },
        });

        const boundedSeq = Math.min(Math.max(1, input.sequence), stops.length);
        const ordered = stops.filter((s) => s.id !== id);
        ordered.splice(boundedSeq - 1, 0, target);

        for (let i = 0; i < ordered.length; i++) {
          await tx.stop.update({
            where: { id: ordered[i].id },
            data: { sequence: i + 10_001 },
          });
        }
        for (let i = 0; i < ordered.length; i++) {
          await tx.stop.update({
            where: { id: ordered[i].id },
            data: {
              sequence: i + 1,
              ...(ordered[i].id === id
                ? {
                    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
                    ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
                    ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
                  }
                : {}),
            },
          });
        }

        return tx.stop.findUniqueOrThrow({ where: { id } });
      }

      return tx.stop.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
          ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
        },
      });
    });

    return mapStop(updated);
  },

  async deleteStop(id: string): Promise<void> {
    const target = await prisma.stop.findUnique({ where: { id } });
    if (!target) throw new NotFoundError("Stop not found.");

    const [studentCount, pickupRequestCount] = await prisma.$transaction([
      prisma.studentAssignment.count({ where: { stopId: id } }),
      prisma.pickupRequest.count({ where: { stopId: id } }),
    ]);

    if (studentCount > 0 || pickupRequestCount > 0) {
      throw new ConflictError(
        "Cannot delete stop referenced by student assignments or pickup requests.",
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.stop.delete({ where: { id } });
      const remaining = await tx.stop.findMany({
        where: { routeId: target.routeId },
        orderBy: { sequence: "asc" },
      });
      for (let i = 0; i < remaining.length; i++) {
        await tx.stop.update({
          where: { id: remaining[i].id },
          data: { sequence: i + 10_001 },
        });
      }
      for (let i = 0; i < remaining.length; i++) {
        await tx.stop.update({
          where: { id: remaining[i].id },
          data: { sequence: i + 1 },
        });
      }
    });
  },
};
