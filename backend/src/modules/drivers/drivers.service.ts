import type { Prisma, VoiceLanguage } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { ConflictError, NotFoundError } from "../../shared/utils/errors";
import type { PaginatedResult } from "../../shared/utils/pagination";
import { hashPassword } from "../../shared/utils/password";
import { routesService, type StopDto } from "../routes/routes.service";
import { usersService } from "../users/users.service";

export interface DriverDto {
  id: string;
  name: string;
  email: string;
  role: "DRIVER";
  phone?: string;
  isActive: boolean;
  employeeId?: string;
  preferredLanguage: VoiceLanguage;
  isAvailable: boolean;
  assignedBusId?: string;
  assignedBus?: { id: string; number: string; plate: string; routeId?: string; routeName?: string };
  createdAt: Date;
  updatedAt: Date;
}

export interface DriverAssignmentResponse {
  bus: {
    id: string;
    number: string;
    plate: string;
    capacity: number;
    isActive: boolean;
  } | null;
  route: {
    id: string;
    name: string;
    stops: StopDto[];
  } | null;
  studentCount: number;
  preferredLanguage: VoiceLanguage;
}

const driverInclude = {
  driverProfile: true,
  assignedBus: {
    include: {
      assignedRoute: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.UserInclude;

type DriverWithProfile = Prisma.UserGetPayload<{ include: typeof driverInclude }>;

function mapDriver(u: DriverWithProfile): DriverDto {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: "DRIVER",
    phone: u.phone ?? undefined,
    isActive: u.isActive,
    employeeId: u.driverProfile?.employeeId ?? undefined,
    preferredLanguage: u.driverProfile?.preferredLanguage ?? "ENGLISH",
    isAvailable: u.driverProfile?.isAvailable ?? true,
    assignedBusId: u.assignedBus?.id,
    assignedBus: u.assignedBus
      ? {
          id: u.assignedBus.id,
          number: u.assignedBus.number,
          plate: u.assignedBus.plate,
          routeId: u.assignedBus.assignedRoute?.id,
          routeName: u.assignedBus.assignedRoute?.name,
        }
      : undefined,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export const driversService = {
  async listDrivers(filter: {
    search?: string;
    available?: boolean;
    isActive?: boolean;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<DriverDto>> {
    const where: Prisma.UserWhereInput = {
      role: "DRIVER",
      ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
      ...(filter.available !== undefined
        ? { driverProfile: { isAvailable: filter.available } }
        : {}),
      ...(filter.search
        ? {
            OR: [
              { name: { contains: filter.search, mode: "insensitive" } },
              { email: { contains: filter.search, mode: "insensitive" } },
              { phone: { contains: filter.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [total, rows] = await prisma.$transaction([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        include: driverInclude,
        orderBy: { createdAt: "desc" },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
    ]);

    return { items: rows.map(mapDriver), total, page: filter.page, limit: filter.limit };
  },

  async findDriverById(id: string): Promise<DriverDto | null> {
    const row = await prisma.user.findFirst({
      where: { id, role: "DRIVER" },
      include: driverInclude,
    });
    return row ? mapDriver(row) : null;
  },

  async getDriver(id: string): Promise<DriverDto> {
    const driver = await this.findDriverById(id);
    if (!driver) throw new NotFoundError("Driver not found.");
    return driver;
  },

  async createDriver(input: {
    name: string;
    email: string;
    phone: string;
    password: string;
    employeeId?: string;
    preferredLanguage?: VoiceLanguage;
    isAvailable?: boolean;
    isActive?: boolean;
  }): Promise<DriverDto> {
    const email = input.email.trim().toLowerCase();
    await usersService.ensureUniqueEmail(email);

    const passwordHash = await hashPassword(input.password);
    const row = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email,
        passwordHash,
        role: "DRIVER",
        phone: input.phone.trim(),
        isActive: input.isActive ?? true,
        driverProfile: {
          create: {
            employeeId: input.employeeId?.trim() ?? null,
            preferredLanguage: input.preferredLanguage ?? "ENGLISH",
            isAvailable: input.isAvailable ?? true,
          },
        },
      },
      include: driverInclude,
    });
    return mapDriver(row);
  },

  async updateDriver(
    id: string,
    input: Partial<{
      name: string;
      email: string;
      phone: string;
      password: string;
      employeeId: string | null;
      preferredLanguage: VoiceLanguage;
      isAvailable: boolean;
      isActive: boolean;
    }>,
  ): Promise<DriverDto> {
    const existing = await prisma.user.findFirst({ where: { id, role: "DRIVER" } });
    if (!existing) throw new NotFoundError("Driver not found.");

    if (input.email) {
      await usersService.ensureUniqueEmail(input.email, id);
    }

    const passwordHash = input.password ? await hashPassword(input.password) : undefined;
    const employeeId = input.employeeId === null ? null : input.employeeId?.trim();

    const row = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.email !== undefined ? { email: input.email.trim().toLowerCase() } : {}),
          ...(passwordHash !== undefined ? { passwordHash } : {}),
          ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });

      if (
        employeeId !== undefined ||
        input.preferredLanguage !== undefined ||
        input.isAvailable !== undefined
      ) {
        await tx.driverProfile.upsert({
          where: { userId: id },
          update: {
            ...(employeeId !== undefined ? { employeeId } : {}),
            ...(input.preferredLanguage !== undefined
              ? { preferredLanguage: input.preferredLanguage }
              : {}),
            ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
          },
          create: {
            userId: id,
            employeeId: employeeId ?? null,
            preferredLanguage: input.preferredLanguage ?? "ENGLISH",
            isAvailable: input.isAvailable ?? true,
          },
        });
      }

      return tx.user.findFirstOrThrow({ where: { id }, include: driverInclude });
    });

    return mapDriver(row);
  },

  async deleteDriver(id: string): Promise<void> {
    const existing = await this.findDriverById(id);
    if (!existing) throw new NotFoundError("Driver not found.");

    const [busCount, tripCount] = await prisma.$transaction([
      prisma.bus.count({ where: { assignedDriverId: id } }),
      prisma.trip.count({ where: { driverId: id } }),
    ]);

    if (busCount > 0 || tripCount > 0) {
      throw new ConflictError(
        "Cannot delete driver currently assigned to a bus or historical trips. Unassign or deactivate instead.",
      );
    }

    await prisma.user.deleteMany({ where: { id, role: "DRIVER" } });
  },

  async getDriverAssignment(driverId: string): Promise<DriverAssignmentResponse> {
    const driver = await this.findDriverById(driverId);
    if (!driver) throw new NotFoundError("Driver profile not found.");

    const bus = await prisma.bus.findUnique({
      where: { assignedDriverId: driverId },
      include: { _count: { select: { studentAssignments: true } } },
    });

    if (!bus) {
      return {
        bus: null,
        route: null,
        studentCount: 0,
        preferredLanguage: driver.preferredLanguage,
      };
    }

    const route = bus.assignedRouteId
      ? await routesService.findRouteById(bus.assignedRouteId)
      : null;

    return {
      bus: {
        id: bus.id,
        number: bus.number,
        plate: bus.plate,
        capacity: bus.capacity,
        isActive: bus.isActive,
      },
      route: route ? { id: route.id, name: route.name, stops: route.stops } : null,
      studentCount: bus._count.studentAssignments,
      preferredLanguage: driver.preferredLanguage,
    };
  },

  async updateDriverPreferences(
    driverId: string,
    preferredLanguage: VoiceLanguage,
  ): Promise<{ preferredLanguage: VoiceLanguage }> {
    const updated = await this.updateDriver(driverId, { preferredLanguage });
    return { preferredLanguage: updated.preferredLanguage };
  },
};
