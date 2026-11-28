import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { BadRequestError, ConflictError, NotFoundError } from "../../shared/utils/errors";
import type { PaginatedResult } from "../../shared/utils/pagination";
import { hashPassword } from "../../shared/utils/password";
import { busesService } from "../buses/buses.service";
import { routesService } from "../routes/routes.service";
import { usersService } from "../users/users.service";

export interface StudentAssignmentDto {
  id: string;
  studentId: string;
  busId: string;
  routeId: string;
  stopId: string;
  assignedAt: Date;
  updatedAt: Date;
  bus?: { id: string; number: string; plate: string };
  route?: { id: string; name: string };
  stop?: { id: string; name: string; sequence: number; latitude: number; longitude: number };
}

export interface StudentDto {
  id: string;
  name: string;
  email: string;
  role: "STUDENT";
  phone?: string;
  registerNumber?: string;
  department?: string;
  year?: number;
  isActive: boolean;
  assignment: StudentAssignmentDto | null;
  createdAt: Date;
  updatedAt: Date;
}

const studentInclude = {
  studentAssignment: {
    include: {
      bus: { select: { id: true, number: true, plate: true } },
      route: { select: { id: true, name: true } },
      stop: { select: { id: true, name: true, sequence: true, latitude: true, longitude: true } },
    },
  },
} satisfies Prisma.UserInclude;

type StudentWithAssignment = Prisma.UserGetPayload<{ include: typeof studentInclude }>;

function mapStudent(u: StudentWithAssignment): StudentDto {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: "STUDENT",
    phone: u.phone ?? undefined,
    registerNumber: u.registerNumber ?? undefined,
    department: u.department ?? undefined,
    year: u.year ?? undefined,
    isActive: u.isActive,
    assignment: u.studentAssignment
      ? {
          id: u.studentAssignment.id,
          studentId: u.studentAssignment.studentId,
          busId: u.studentAssignment.busId,
          routeId: u.studentAssignment.routeId,
          stopId: u.studentAssignment.stopId,
          assignedAt: u.studentAssignment.assignedAt,
          updatedAt: u.studentAssignment.updatedAt,
          bus: u.studentAssignment.bus,
          route: u.studentAssignment.route,
          stop: u.studentAssignment.stop,
        }
      : null,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export const studentsService = {
  async listStudents(filter: {
    search?: string;
    department?: string;
    year?: number;
    assigned?: boolean;
    isActive?: boolean;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<StudentDto>> {
    const where: Prisma.UserWhereInput = {
      role: "STUDENT",
      ...(filter.department ? { department: filter.department } : {}),
      ...(filter.year ? { year: filter.year } : {}),
      ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
      ...(filter.assigned !== undefined
        ? filter.assigned
          ? { studentAssignment: { isNot: null } }
          : { studentAssignment: null }
        : {}),
      ...(filter.search
        ? {
            OR: [
              { name: { contains: filter.search, mode: "insensitive" } },
              { email: { contains: filter.search, mode: "insensitive" } },
              { registerNumber: { contains: filter.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [total, rows] = await prisma.$transaction([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        include: studentInclude,
        orderBy: { createdAt: "desc" },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
    ]);

    return { items: rows.map(mapStudent), total, page: filter.page, limit: filter.limit };
  },

  async findStudentById(id: string): Promise<StudentDto | null> {
    const row = await prisma.user.findFirst({
      where: { id, role: "STUDENT" },
      include: studentInclude,
    });
    return row ? mapStudent(row) : null;
  },

  async getStudent(id: string): Promise<StudentDto> {
    const student = await this.findStudentById(id);
    if (!student) throw new NotFoundError("Student not found.");
    return student;
  },

  async createStudent(input: {
    name: string;
    email: string;
    registerNumber: string;
    department: string;
    year: number;
    phone: string;
    password: string;
    isActive?: boolean;
  }): Promise<StudentDto> {
    const email = input.email.trim().toLowerCase();
    const registerNumber = input.registerNumber.trim().toUpperCase();

    await usersService.ensureUniqueEmail(email);
    await usersService.ensureUniqueRegisterNumber(registerNumber);

    const passwordHash = await hashPassword(input.password);
    const row = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email,
        passwordHash,
        role: "STUDENT",
        registerNumber,
        department: input.department,
        year: input.year,
        phone: input.phone.trim(),
        isActive: input.isActive ?? true,
      },
      include: studentInclude,
    });
    return mapStudent(row);
  },

  async updateStudent(
    id: string,
    input: Partial<{
      name: string;
      email: string;
      registerNumber: string;
      department: string;
      year: number;
      phone: string;
      password: string;
      isActive: boolean;
    }>,
  ): Promise<StudentDto> {
    const existing = await prisma.user.findFirst({ where: { id, role: "STUDENT" } });
    if (!existing) throw new NotFoundError("Student not found.");

    if (input.email) {
      await usersService.ensureUniqueEmail(input.email, id);
    }
    if (input.registerNumber) {
      await usersService.ensureUniqueRegisterNumber(input.registerNumber, id);
    }

    const passwordHash = input.password ? await hashPassword(input.password) : undefined;
    const row = await prisma.user.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.email !== undefined ? { email: input.email.trim().toLowerCase() } : {}),
        ...(passwordHash !== undefined ? { passwordHash } : {}),
        ...(input.registerNumber !== undefined
          ? { registerNumber: input.registerNumber.trim().toUpperCase() }
          : {}),
        ...(input.department !== undefined ? { department: input.department } : {}),
        ...(input.year !== undefined ? { year: input.year } : {}),
        ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: studentInclude,
    });
    return mapStudent(row);
  },

  async assignStudent(
    studentId: string,
    payload: { busId: null } | { busId: string; routeId: string; stopId: string },
  ): Promise<StudentAssignmentDto | null> {
    const student = await this.findStudentById(studentId);
    if (!student) throw new NotFoundError("Student not found.");

    if (payload.busId === null) {
      await prisma.studentAssignment.deleteMany({ where: { studentId } });
      return null;
    }

    const bus = await busesService.findBusById(payload.busId);
    if (!bus) throw new NotFoundError("Assigned bus not found.");
    if (!bus.isActive) throw new BadRequestError("Cannot assign student to an inactive bus.");

    const route = await routesService.findRouteById(payload.routeId);
    if (!route) throw new NotFoundError("Assigned route not found.");
    if (!route.isActive) throw new BadRequestError("Cannot assign student to an inactive route.");

    if (bus.assignedRouteId && bus.assignedRouteId !== route.id) {
      throw new BadRequestError("Selected route does not match the bus's assigned route.");
    }

    const stop = route.stops.find((s) => s.id === payload.stopId);
    if (!stop) {
      throw new BadRequestError("Selected boarding stop does not belong to the chosen route.");
    }

    return prisma.studentAssignment.upsert({
      where: { studentId },
      update: {
        busId: bus.id,
        routeId: route.id,
        stopId: stop.id,
      },
      create: {
        studentId,
        busId: bus.id,
        routeId: route.id,
        stopId: stop.id,
      },
      include: {
        bus: { select: { id: true, number: true, plate: true } },
        route: { select: { id: true, name: true } },
        stop: { select: { id: true, name: true, sequence: true, latitude: true, longitude: true } },
      },
    });
  },

  async deleteStudent(id: string): Promise<void> {
    const student = await this.findStudentById(id);
    if (!student) throw new NotFoundError("Student not found.");

    const reqCount = await prisma.pickupRequest.count({ where: { studentId: id } });
    if (reqCount > 0) {
      throw new ConflictError(
        "Cannot delete student with existing pickup request records. Deactivate the student instead.",
      );
    }

    await prisma.user.deleteMany({ where: { id, role: "STUDENT" } });
  },
};
