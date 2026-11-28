import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { BadRequestError, ConflictError, NotFoundError } from "../../shared/utils/errors";
import type { PaginatedResult } from "../../shared/utils/pagination";
import { driversService } from "../drivers/drivers.service";
import { routesService } from "../routes/routes.service";

export interface BusDto {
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
  createdAt: Date;
  updatedAt: Date;
}

const busInclude = {
  assignedDriver: { select: { id: true, name: true, email: true, phone: true } },
  assignedRoute: { select: { id: true, name: true } },
  _count: { select: { studentAssignments: true } },
} satisfies Prisma.BusInclude;

type BusWithRelations = Prisma.BusGetPayload<{ include: typeof busInclude }>;

function mapBus(b: BusWithRelations): BusDto {
  return {
    id: b.id,
    number: b.number,
    plate: b.plate,
    capacity: b.capacity,
    assignedDriverId: b.assignedDriverId ?? undefined,
    assignedRouteId: b.assignedRouteId ?? undefined,
    isActive: b.isActive,
    assignedDriver: b.assignedDriver
      ? {
          id: b.assignedDriver.id,
          name: b.assignedDriver.name,
          email: b.assignedDriver.email,
          phone: b.assignedDriver.phone ?? undefined,
        }
      : undefined,
    assignedRoute: b.assignedRoute ?? undefined,
    studentCount: b._count.studentAssignments,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  };
}

async function validateBusAssignments(
  busId: string | null,
  assignedDriverId?: string | null,
  assignedRouteId?: string | null,
): Promise<void> {
  if (assignedDriverId) {
    const driver = await driversService.findDriverById(assignedDriverId);
    if (!driver) throw new NotFoundError("Assigned driver not found.");
    if (!driver.isActive) {
      throw new BadRequestError("Cannot assign an inactive driver to a bus.");
    }
    const existingDriverBus = await busesService.findBusByDriverId(assignedDriverId);
    if (existingDriverBus && existingDriverBus.id !== busId) {
      throw new ConflictError(`Driver is already assigned to bus ${existingDriverBus.number}.`);
    }
  }

  if (assignedRouteId) {
    const route = await routesService.findRouteById(assignedRouteId);
    if (!route) throw new NotFoundError("Assigned route not found.");
    if (!route.isActive) {
      throw new BadRequestError("Cannot assign an inactive route to a bus.");
    }
  }
}

export const busesService = {
  async listBuses(filter: {
    search?: string;
    active?: boolean;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<BusDto>> {
    const where: Prisma.BusWhereInput = {
      ...(filter.active !== undefined ? { isActive: filter.active } : {}),
      ...(filter.search
        ? {
            OR: [
              { number: { contains: filter.search, mode: "insensitive" } },
              { plate: { contains: filter.search, mode: "insensitive" } },
              { assignedDriver: { name: { contains: filter.search, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [total, rows] = await prisma.$transaction([
      prisma.bus.count({ where }),
      prisma.bus.findMany({
        where,
        include: busInclude,
        orderBy: { number: "asc" },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
    ]);

    return { items: rows.map(mapBus), total, page: filter.page, limit: filter.limit };
  },

  async findBusById(id: string): Promise<BusDto | null> {
    const row = await prisma.bus.findUnique({ where: { id }, include: busInclude });
    return row ? mapBus(row) : null;
  },

  async findBusByDriverId(driverId: string): Promise<BusDto | null> {
    const row = await prisma.bus.findUnique({
      where: { assignedDriverId: driverId },
      include: busInclude,
    });
    return row ? mapBus(row) : null;
  },

  async getBus(id: string): Promise<BusDto> {
    const bus = await this.findBusById(id);
    if (!bus) throw new NotFoundError("Bus not found.");
    return bus;
  },

  async createBus(input: {
    number: string;
    plate: string;
    capacity: number;
    assignedDriverId?: string | null;
    assignedRouteId?: string | null;
    isActive?: boolean;
  }): Promise<BusDto> {
    await validateBusAssignments(null, input.assignedDriverId, input.assignedRouteId);
    const row = await prisma.bus.create({
      data: {
        number: input.number.trim().toUpperCase(),
        plate: input.plate.trim().toUpperCase(),
        capacity: input.capacity,
        assignedDriverId: input.assignedDriverId ?? null,
        assignedRouteId: input.assignedRouteId ?? null,
        isActive: input.isActive ?? true,
      },
      include: busInclude,
    });
    return mapBus(row);
  },

  async updateBus(
    id: string,
    input: Partial<{
      number: string;
      plate: string;
      capacity: number;
      assignedDriverId: string | null;
      assignedRouteId: string | null;
      isActive: boolean;
    }>,
  ): Promise<BusDto> {
    const existing = await prisma.bus.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Bus not found.");

    await validateBusAssignments(id, input.assignedDriverId, input.assignedRouteId);
    const row = await prisma.bus.update({
      where: { id },
      data: {
        ...(input.number !== undefined ? { number: input.number.trim().toUpperCase() } : {}),
        ...(input.plate !== undefined ? { plate: input.plate.trim().toUpperCase() } : {}),
        ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
        ...(input.assignedDriverId !== undefined
          ? { assignedDriverId: input.assignedDriverId }
          : {}),
        ...(input.assignedRouteId !== undefined ? { assignedRouteId: input.assignedRouteId } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: busInclude,
    });
    return mapBus(row);
  },

  async deleteBus(id: string): Promise<void> {
    const existing = await this.findBusById(id);
    if (!existing) throw new NotFoundError("Bus not found.");

    const [studentCount, tripCount] = await prisma.$transaction([
      prisma.studentAssignment.count({ where: { busId: id } }),
      prisma.trip.count({ where: { busId: id } }),
    ]);

    if (studentCount > 0 || tripCount > 0) {
      throw new ConflictError(
        "Cannot delete bus with assigned students or historical trips. Deactivate the bus instead.",
      );
    }

    await prisma.bus.deleteMany({ where: { id } });
  },
};
