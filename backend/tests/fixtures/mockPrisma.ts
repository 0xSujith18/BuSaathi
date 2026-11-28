import crypto from "node:crypto";
import {
  Prisma,
  type Bus,
  type DriverProfile,
  type LocationPing,
  type Notification,
  type PasswordResetToken,
  type PickupRequest,
  type Role,
  type Route,
  type Stop,
  type StudentAssignment,
  type Trip,
  type User,
  type VoiceAnnouncement,
  type VoiceLanguage,
} from "@prisma/client";

function uniqueError(target: string[]): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(
    `Unique constraint failed on the fields: (${target.join(", ")})`,
    {
      code: "P2002",
      clientVersion: "6.19.0",
      meta: { target },
    },
  );
}

function notFoundError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("Record to update not found.", {
    code: "P2025",
    clientVersion: "6.19.0",
  });
}

function matchStringFilter(value: string | null | undefined, cond: unknown): boolean {
  if (cond === undefined) return true;
  if (cond === null) return value === null || value === undefined;
  if (typeof cond === "string") return value === cond;
  if (typeof cond === "object" && cond !== null) {
    const c = cond as { equals?: string; contains?: string; mode?: "insensitive" };
    const val = value ?? "";
    if (c.equals !== undefined) {
      return c.mode === "insensitive"
        ? val.toLowerCase() === c.equals.toLowerCase()
        : val === c.equals;
    }
    if (c.contains !== undefined) {
      return c.mode === "insensitive"
        ? val.toLowerCase().includes(c.contains.toLowerCase())
        : val.includes(c.contains);
    }
  }
  return false;
}

function matchDateFilter(value: Date | null | undefined, cond: unknown): boolean {
  if (cond === undefined) return true;
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date) return value?.getTime() === cond.getTime();
  if (typeof cond === "object" && cond !== null) {
    if (!value) return false;
    const c = cond as { gt?: Date; gte?: Date; lt?: Date; lte?: Date };
    const t = value.getTime();
    if (c.gt && !(t > c.gt.getTime())) return false;
    if (c.gte && !(t >= c.gte.getTime())) return false;
    if (c.lt && !(t < c.lt.getTime())) return false;
    if (c.lte && !(t <= c.lte.getTime())) return false;
    return true;
  }
  return false;
}

function matchStatusFilter(value: string, cond: unknown): boolean {
  if (cond === undefined) return true;
  if (typeof cond === "string") return value === cond;
  if (typeof cond === "object" && cond !== null) {
    const c = cond as { not?: string; in?: string[] };
    if (c.not !== undefined && value === c.not) return false;
    if (c.in !== undefined && !c.in.includes(value)) return false;
    return true;
  }
  return false;
}

export class MockPrismaStore {
  public users: User[] = [];
  public passwordResetTokens: PasswordResetToken[] = [];
  public driverProfiles: DriverProfile[] = [];
  public routes: Route[] = [];
  public stops: Stop[] = [];
  public buses: Bus[] = [];
  public studentAssignments: StudentAssignment[] = [];
  public trips: Trip[] = [];
  public locationPings: LocationPing[] = [];
  public pickupRequests: PickupRequest[] = [];
  public voiceAnnouncements: VoiceAnnouncement[] = [];
  public notifications: Notification[] = [];

  reset(): void {
    this.users = [];
    this.passwordResetTokens = [];
    this.driverProfiles = [];
    this.routes = [];
    this.stops = [];
    this.buses = [];
    this.studentAssignments = [];
    this.trips = [];
    this.locationPings = [];
    this.pickupRequests = [];
    this.voiceAnnouncements = [];
    this.notifications = [];
  }

  seedUser(input: {
    id?: string;
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
    phone?: string;
    registerNumber?: string;
    department?: string;
    year?: number;
    isActive?: boolean;
    employeeId?: string;
    preferredLanguage?: VoiceLanguage;
    isAvailable?: boolean;
  }): User {
    const now = new Date();
    const user: User = {
      id: input.id ?? crypto.randomUUID(),
      name: input.name,
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      role: input.role,
      phone: input.phone ?? null,
      registerNumber: input.registerNumber?.trim().toUpperCase() ?? null,
      department: input.department ?? null,
      year: input.year ?? null,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(user);
    if (user.role === "DRIVER") {
      this.driverProfiles.push({
        id: crypto.randomUUID(),
        userId: user.id,
        employeeId: input.employeeId ?? null,
        preferredLanguage: input.preferredLanguage ?? "ENGLISH",
        isAvailable: input.isAvailable ?? true,
        createdAt: now,
        updatedAt: now,
      });
    }
    return user;
  }

  private hydrateUser(u: User, include?: Record<string, unknown>) {
    if (!include) return { ...u };
    const out: Record<string, unknown> = { ...u };
    if (include.driverProfile) {
      out.driverProfile = this.driverProfiles.find((p) => p.userId === u.id) ?? null;
    }
    if (include.studentAssignment) {
      const a = this.studentAssignments.find((x) => x.studentId === u.id);
      if (!a) {
        out.studentAssignment = null;
      } else {
        const bus = this.buses.find((b) => b.id === a.busId);
        const route = this.routes.find((r) => r.id === a.routeId);
        const stop = this.stops.find((s) => s.id === a.stopId);
        out.studentAssignment = {
          ...a,
          bus: bus ? { id: bus.id, number: bus.number, plate: bus.plate } : undefined,
          route: route ? { id: route.id, name: route.name } : undefined,
          stop: stop
            ? {
                id: stop.id,
                name: stop.name,
                sequence: stop.sequence,
                latitude: stop.latitude,
                longitude: stop.longitude,
              }
            : undefined,
        };
      }
    }
    if (include.assignedBus) {
      const b = this.buses.find((x) => x.assignedDriverId === u.id);
      if (!b) {
        out.assignedBus = null;
      } else {
        const route = b.assignedRouteId
          ? this.routes.find((r) => r.id === b.assignedRouteId)
          : null;
        out.assignedBus = {
          ...b,
          assignedRoute: route ? { id: route.id, name: route.name } : null,
        };
      }
    }
    return out;
  }

  private matchUser(u: User, where?: Record<string, unknown>): boolean {
    if (!where) return true;
    if (where.id !== undefined && u.id !== where.id) return false;
    if (where.role !== undefined && u.role !== where.role) return false;
    if (where.department !== undefined && u.department !== where.department) return false;
    if (where.year !== undefined && u.year !== where.year) return false;
    if (where.isActive !== undefined && u.isActive !== where.isActive) return false;
    if (where.email !== undefined && !matchStringFilter(u.email, where.email)) return false;
    if (
      where.registerNumber !== undefined &&
      !matchStringFilter(u.registerNumber, where.registerNumber)
    ) {
      return false;
    }
    if (where.studentAssignment !== undefined) {
      const has = this.studentAssignments.some((a) => a.studentId === u.id);
      if (where.studentAssignment === null && has) return false;
      if (where.studentAssignment !== null && !has) return false;
    }
    if (where.driverProfile !== undefined) {
      const dp = this.driverProfiles.find((p) => p.userId === u.id);
      const cond = where.driverProfile as { isAvailable?: boolean };
      if (cond.isAvailable !== undefined && (dp?.isAvailable ?? true) !== cond.isAvailable) {
        return false;
      }
    }
    if (Array.isArray(where.OR)) {
      const ok = where.OR.some((sub) => this.matchUser(u, sub as Record<string, unknown>));
      if (!ok) return false;
    }
    return true;
  }

  private hydrateRoute(r: Route) {
    const stops = this.stops
      .filter((s) => s.routeId === r.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((s) => ({ ...s }));
    return {
      ...r,
      stops,
      _count: {
        buses: this.buses.filter((b) => b.assignedRouteId === r.id).length,
        studentAssignments: this.studentAssignments.filter((a) => a.routeId === r.id).length,
      },
    };
  }

  private hydrateBus(b: Bus, include?: Record<string, unknown>) {
    const driver = b.assignedDriverId ? this.users.find((u) => u.id === b.assignedDriverId) : null;
    const route = b.assignedRouteId ? this.routes.find((r) => r.id === b.assignedRouteId) : null;
    const tripsInclude = include?.trips as { where?: Record<string, unknown> } | undefined;

    return {
      ...b,
      assignedDriver: driver
        ? { id: driver.id, name: driver.name, email: driver.email, phone: driver.phone }
        : null,
      assignedRoute: route ? { id: route.id, name: route.name } : null,
      _count: {
        studentAssignments: this.studentAssignments.filter((a) => a.busId === b.id).length,
      },
      ...(tripsInclude
        ? {
            trips: this.trips
              .filter((t) => t.busId === b.id && this.matchTrip(t, tripsInclude.where))
              .map((t) => ({ ...t })),
          }
        : {}),
    };
  }

  private hydrateTrip(t: Trip) {
    const bus = this.buses.find((b) => b.id === t.busId)!;
    const driver = this.users.find((u) => u.id === t.driverId)!;
    const driverProfile = this.driverProfiles.find((p) => p.userId === t.driverId);
    const route = this.routes.find((r) => r.id === t.routeId)!;
    const stops = this.stops
      .filter((s) => s.routeId === route.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((s) => ({ ...s }));

    return {
      ...t,
      bus: {
        id: bus.id,
        number: bus.number,
        plate: bus.plate,
        capacity: bus.capacity,
        _count: {
          studentAssignments: this.studentAssignments.filter((a) => a.busId === bus.id).length,
        },
      },
      driver: {
        id: driver.id,
        name: driver.name,
        phone: driver.phone,
        driverProfile: driverProfile
          ? { preferredLanguage: driverProfile.preferredLanguage }
          : null,
      },
      route: {
        id: route.id,
        name: route.name,
        stops,
      },
    };
  }

  private matchTrip(t: Trip, where?: Record<string, unknown>): boolean {
    if (!where) return true;
    if (where.id !== undefined && t.id !== where.id) return false;
    if (where.busId !== undefined && t.busId !== where.busId) return false;
    if (where.driverId !== undefined && t.driverId !== where.driverId) return false;
    if (where.routeId !== undefined && t.routeId !== where.routeId) return false;
    if (where.status !== undefined && !matchStatusFilter(t.status, where.status)) return false;
    if (where.startedAt !== undefined && !matchDateFilter(t.startedAt, where.startedAt)) {
      return false;
    }
    if (
      where.lastLocationAt !== undefined &&
      !matchDateFilter(t.lastLocationAt, where.lastLocationAt)
    ) {
      return false;
    }
    if (Array.isArray(where.AND)) {
      if (!where.AND.every((sub) => this.matchTrip(t, sub as Record<string, unknown>))) {
        return false;
      }
    }
    if (Array.isArray(where.OR)) {
      if (!where.OR.some((sub) => this.matchTrip(t, sub as Record<string, unknown>))) {
        return false;
      }
    }
    return true;
  }

  private hydratePickup(r: PickupRequest) {
    const student = this.users.find((u) => u.id === r.studentId)!;
    const stop = this.stops.find((s) => s.id === r.stopId)!;
    const trip = this.trips.find((t) => t.id === r.tripId)!;
    const bus = this.buses.find((b) => b.id === trip.busId)!;
    const route = this.routes.find((rt) => rt.id === trip.routeId)!;

    return {
      ...r,
      student: {
        id: student.id,
        name: student.name,
        registerNumber: student.registerNumber,
        department: student.department,
        year: student.year,
        phone: student.phone,
      },
      stop: {
        id: stop.id,
        name: stop.name,
        sequence: stop.sequence,
        latitude: stop.latitude,
        longitude: stop.longitude,
      },
      trip: {
        id: trip.id,
        busId: trip.busId,
        driverId: trip.driverId,
        routeId: trip.routeId,
        status: trip.status,
        bus: { number: bus.number },
        route: { name: route.name },
      },
    };
  }

  private matchPickup(r: PickupRequest, where?: Record<string, unknown>): boolean {
    if (!where) return true;
    if (where.id !== undefined && r.id !== where.id) return false;
    if (where.studentId !== undefined && r.studentId !== where.studentId) return false;
    if (where.tripId !== undefined && r.tripId !== where.tripId) return false;
    if (where.stopId !== undefined && r.stopId !== where.stopId) return false;
    if (where.status !== undefined && !matchStatusFilter(r.status, where.status)) return false;
    if (where.createdAt !== undefined && !matchDateFilter(r.createdAt, where.createdAt)) {
      return false;
    }
    if (where.expiresAt !== undefined && !matchDateFilter(r.expiresAt, where.expiresAt)) {
      return false;
    }
    return true;
  }

  private hydrateVoice(v: VoiceAnnouncement) {
    const pr = this.pickupRequests.find((r) => r.id === v.pickupRequestId)!;
    const stop = this.stops.find((s) => s.id === pr.stopId)!;
    const student = this.users.find((u) => u.id === pr.studentId)!;
    return {
      ...v,
      pickupRequest: {
        stop: { name: stop.name },
        student: { name: student.name },
      },
    };
  }

  public readonly client = {
    $queryRaw: async () => [1],
    $disconnect: async () => undefined,
    $transaction: async (arg: unknown) => {
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      if (typeof arg === "function") {
        return (arg as (tx: unknown) => Promise<unknown>)(this.client);
      }
      throw new Error("Unsupported $transaction call");
    },

    user: {
      findUnique: async ({
        where,
        include,
      }: {
        where: { id?: string; email?: string };
        include?: Record<string, unknown>;
      }) => {
        const u = this.users.find(
          (x) =>
            (where.id !== undefined && x.id === where.id) ||
            (where.email !== undefined && x.email === where.email),
        );
        return u ? this.hydrateUser(u, include) : null;
      },
      findFirst: async ({
        where,
        include,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
      }) => {
        const u = this.users.find((x) => this.matchUser(x, where));
        return u ? this.hydrateUser(u, include) : null;
      },
      findFirstOrThrow: async ({
        where,
        include,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
      }) => {
        const u = this.users.find((x) => this.matchUser(x, where));
        if (!u) throw notFoundError();
        return this.hydrateUser(u, include);
      },
      findMany: async ({
        where,
        include,
        skip = 0,
        take,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
        skip?: number;
        take?: number;
      } = {}) => {
        const list = this.users.filter((x) => this.matchUser(x, where));
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((u) => this.hydrateUser(u, include));
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) =>
        this.users.filter((x) => this.matchUser(x, where)).length,
      create: async ({
        data,
        include,
      }: {
        data: Record<string, unknown>;
        include?: Record<string, unknown>;
      }) => {
        const email = String(data.email).toLowerCase();
        if (this.users.some((u) => u.email.toLowerCase() === email)) throw uniqueError(["email"]);
        const reg = data.registerNumber ? String(data.registerNumber).toUpperCase() : null;
        if (reg && this.users.some((u) => u.registerNumber?.toUpperCase() === reg)) {
          throw uniqueError(["registerNumber"]);
        }
        const dpCreate = (data.driverProfile as { create?: Record<string, unknown> } | undefined)
          ?.create;
        if (
          dpCreate?.employeeId &&
          this.driverProfiles.some((p) => p.employeeId === dpCreate.employeeId)
        ) {
          throw uniqueError(["employeeId"]);
        }

        const now = new Date();
        const user: User = {
          id: crypto.randomUUID(),
          name: String(data.name),
          email,
          passwordHash: String(data.passwordHash),
          role: data.role as Role,
          phone: (data.phone as string | null | undefined) ?? null,
          registerNumber: reg,
          department: (data.department as string | null | undefined) ?? null,
          year: (data.year as number | null | undefined) ?? null,
          isActive: (data.isActive as boolean | undefined) ?? true,
          createdAt: now,
          updatedAt: now,
        };
        this.users.push(user);

        if (dpCreate) {
          this.driverProfiles.push({
            id: crypto.randomUUID(),
            userId: user.id,
            employeeId: (dpCreate.employeeId as string | null | undefined) ?? null,
            preferredLanguage:
              (dpCreate.preferredLanguage as VoiceLanguage | undefined) ?? "ENGLISH",
            isAvailable: (dpCreate.isAvailable as boolean | undefined) ?? true,
            createdAt: now,
            updatedAt: now,
          });
        }
        return this.hydrateUser(user, include);
      },
      update: async ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
        include?: Record<string, unknown>;
      }) => {
        const u = this.users.find((x) => x.id === where.id);
        if (!u) throw notFoundError();
        if (
          typeof data.email === "string" &&
          this.users.some(
            (x) => x.id !== u.id && x.email.toLowerCase() === data.email!.toString().toLowerCase(),
          )
        ) {
          throw uniqueError(["email"]);
        }
        if (
          typeof data.registerNumber === "string" &&
          this.users.some(
            (x) =>
              x.id !== u.id &&
              x.registerNumber?.toUpperCase() === data.registerNumber!.toString().toUpperCase(),
          )
        ) {
          throw uniqueError(["registerNumber"]);
        }
        Object.assign(u, data, { updatedAt: new Date() });
        return this.hydrateUser(u, include);
      },
      deleteMany: async ({ where }: { where: { id?: string; role?: Role } }) => {
        const before = this.users.length;
        const removedIds = new Set(
          this.users
            .filter(
              (u) =>
                (where.id === undefined || u.id === where.id) &&
                (where.role === undefined || u.role === where.role),
            )
            .map((u) => u.id),
        );
        this.users = this.users.filter((u) => !removedIds.has(u.id));
        this.driverProfiles = this.driverProfiles.filter((p) => !removedIds.has(p.userId));
        this.studentAssignments = this.studentAssignments.filter(
          (a) => !removedIds.has(a.studentId),
        );
        return { count: before - this.users.length };
      },
    },

    passwordResetToken: {
      create: async ({
        data,
      }: {
        data: { userId: string; tokenHash: string; expiresAt: Date };
      }) => {
        const record: PasswordResetToken = {
          id: crypto.randomUUID(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          usedAt: null,
          createdAt: new Date(),
        };
        this.passwordResetTokens.push(record);
        return { ...record };
      },
      findFirst: async ({
        where,
      }: {
        where: { tokenHash?: string; usedAt?: Date | null; expiresAt?: unknown };
      }) => {
        const found = this.passwordResetTokens.find(
          (t) =>
            (where.tokenHash === undefined || t.tokenHash === where.tokenHash) &&
            (where.usedAt === undefined || t.usedAt === where.usedAt) &&
            matchDateFilter(t.expiresAt, where.expiresAt),
        );
        return found ? { ...found } : null;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<PasswordResetToken>;
      }) => {
        const found = this.passwordResetTokens.find((t) => t.id === where.id);
        if (!found) throw notFoundError();
        Object.assign(found, data);
        return { ...found };
      },
    },

    driverProfile: {
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { userId: string };
        update: Partial<DriverProfile>;
        create: Partial<DriverProfile> & { userId: string };
      }) => {
        const existing = this.driverProfiles.find((p) => p.userId === where.userId);
        const empId = existing ? update.employeeId : create.employeeId;
        if (
          empId &&
          this.driverProfiles.some((p) => p.userId !== where.userId && p.employeeId === empId)
        ) {
          throw uniqueError(["employeeId"]);
        }
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return { ...existing };
        }
        const now = new Date();
        const created: DriverProfile = {
          id: crypto.randomUUID(),
          userId: create.userId,
          employeeId: create.employeeId ?? null,
          preferredLanguage: create.preferredLanguage ?? "ENGLISH",
          isAvailable: create.isAvailable ?? true,
          createdAt: now,
          updatedAt: now,
        };
        this.driverProfiles.push(created);
        return { ...created };
      },
    },

    route: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const r = this.routes.find((x) => x.id === where.id);
        return r ? this.hydrateRoute(r) : null;
      },
      findMany: async ({ where }: { where?: { isActive?: boolean } } = {}) => {
        return this.routes
          .filter((r) => (where?.isActive !== undefined ? r.isActive === where.isActive : true))
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((r) => this.hydrateRoute(r));
      },
      create: async ({
        data,
      }: {
        data: {
          name: string;
          description?: string | null;
          isActive?: boolean;
          stops?: {
            create: Array<{ name: string; latitude: number; longitude: number; sequence: number }>;
          };
        };
      }) => {
        if (this.routes.some((r) => r.name.toLowerCase() === data.name.toLowerCase())) {
          throw uniqueError(["name"]);
        }
        const now = new Date();
        const route: Route = {
          id: crypto.randomUUID(),
          name: data.name,
          description: data.description ?? null,
          isActive: data.isActive ?? true,
          createdAt: now,
          updatedAt: now,
        };
        this.routes.push(route);
        data.stops?.create.forEach((s) => {
          this.stops.push({
            id: crypto.randomUUID(),
            routeId: route.id,
            name: s.name,
            latitude: s.latitude,
            longitude: s.longitude,
            sequence: s.sequence,
            createdAt: now,
          });
        });
        return this.hydrateRoute(route);
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<Route> }) => {
        const r = this.routes.find((x) => x.id === where.id);
        if (!r) throw notFoundError();
        if (
          data.name &&
          this.routes.some(
            (x) => x.id !== r.id && x.name.toLowerCase() === data.name!.toLowerCase(),
          )
        ) {
          throw uniqueError(["name"]);
        }
        Object.assign(r, data, { updatedAt: new Date() });
        return this.hydrateRoute(r);
      },
      deleteMany: async ({ where }: { where: { id: string } }) => {
        const before = this.routes.length;
        this.routes = this.routes.filter((r) => r.id !== where.id);
        this.stops = this.stops.filter((s) => s.routeId !== where.id);
        return { count: before - this.routes.length };
      },
      count: async ({ where }: { where?: { isActive?: boolean } } = {}) =>
        this.routes.filter((r) =>
          where?.isActive !== undefined ? r.isActive === where.isActive : true,
        ).length,
    },

    stop: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const s = this.stops.find((x) => x.id === where.id);
        return s ? { ...s } : null;
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const s = this.stops.find((x) => x.id === where.id);
        if (!s) throw notFoundError();
        return { ...s };
      },
      findMany: async ({ where }: { where?: { routeId?: string } } = {}) =>
        this.stops
          .filter((s) => (where?.routeId ? s.routeId === where.routeId : true))
          .sort((a, b) => a.sequence - b.sequence)
          .map((s) => ({ ...s })),
      create: async ({
        data,
      }: {
        data: {
          routeId: string;
          name: string;
          latitude: number;
          longitude: number;
          sequence: number;
        };
      }) => {
        if (this.stops.some((s) => s.routeId === data.routeId && s.sequence === data.sequence)) {
          throw uniqueError(["routeId", "sequence"]);
        }
        const stop: Stop = {
          id: crypto.randomUUID(),
          routeId: data.routeId,
          name: data.name,
          latitude: data.latitude,
          longitude: data.longitude,
          sequence: data.sequence,
          createdAt: new Date(),
        };
        this.stops.push(stop);
        return { ...stop };
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<Stop> }) => {
        const s = this.stops.find((x) => x.id === where.id);
        if (!s) throw notFoundError();
        if (
          data.sequence !== undefined &&
          this.stops.some(
            (x) => x.id !== s.id && x.routeId === s.routeId && x.sequence === data.sequence,
          )
        ) {
          throw uniqueError(["routeId", "sequence"]);
        }
        Object.assign(s, data);
        return { ...s };
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = this.stops.findIndex((s) => s.id === where.id);
        if (idx === -1) throw notFoundError();
        const [removed] = this.stops.splice(idx, 1);
        return { ...removed };
      },
    },

    bus: {
      findUnique: async ({
        where,
        include,
      }: {
        where: { id?: string; number?: string; plate?: string; assignedDriverId?: string };
        include?: Record<string, unknown>;
      }) => {
        const b = this.buses.find(
          (x) =>
            (where.id !== undefined && x.id === where.id) ||
            (where.number !== undefined && x.number === where.number) ||
            (where.plate !== undefined && x.plate === where.plate) ||
            (where.assignedDriverId !== undefined && x.assignedDriverId === where.assignedDriverId),
        );
        return b ? this.hydrateBus(b, include) : null;
      },
      findMany: async ({
        where,
        include,
        skip = 0,
        take,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
        skip?: number;
        take?: number;
      } = {}) => {
        const matchBus = (b: Bus): boolean => {
          if (!where) return true;
          if (where.isActive !== undefined && b.isActive !== where.isActive) return false;
          if (Array.isArray(where.OR)) {
            const driver = b.assignedDriverId
              ? this.users.find((u) => u.id === b.assignedDriverId)
              : undefined;
            const ok = where.OR.some((clause) => {
              const c = clause as Record<string, unknown>;
              if (c.number) return matchStringFilter(b.number, c.number);
              if (c.plate) return matchStringFilter(b.plate, c.plate);
              if (c.assignedDriver) {
                const dc = c.assignedDriver as { name?: unknown };
                return Boolean(driver && matchStringFilter(driver.name, dc.name));
              }
              return false;
            });
            if (!ok) return false;
          }
          return true;
        };
        const list = this.buses.filter(matchBus).sort((a, b) => a.number.localeCompare(b.number));
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((b) => this.hydrateBus(b, include));
      },
      count: async ({ where }: { where?: { isActive?: boolean } } = {}) =>
        this.buses.filter((b) =>
          where?.isActive !== undefined ? b.isActive === where.isActive : true,
        ).length,
      create: async ({
        data,
        include,
      }: {
        data: Record<string, unknown>;
        include?: Record<string, unknown>;
      }) => {
        if (this.buses.some((b) => b.number === data.number)) throw uniqueError(["number"]);
        if (this.buses.some((b) => b.plate === data.plate)) throw uniqueError(["plate"]);
        if (
          data.assignedDriverId &&
          this.buses.some((b) => b.assignedDriverId === data.assignedDriverId)
        ) {
          throw uniqueError(["assignedDriverId"]);
        }
        const now = new Date();
        const bus: Bus = {
          id: crypto.randomUUID(),
          number: String(data.number),
          plate: String(data.plate),
          capacity: Number(data.capacity ?? 50),
          assignedDriverId: (data.assignedDriverId as string | null | undefined) ?? null,
          assignedRouteId: (data.assignedRouteId as string | null | undefined) ?? null,
          isActive: (data.isActive as boolean | undefined) ?? true,
          createdAt: now,
          updatedAt: now,
        };
        this.buses.push(bus);
        return this.hydrateBus(bus, include);
      },
      update: async ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
        include?: Record<string, unknown>;
      }) => {
        const b = this.buses.find((x) => x.id === where.id);
        if (!b) throw notFoundError();
        if (data.number && this.buses.some((x) => x.id !== b.id && x.number === data.number)) {
          throw uniqueError(["number"]);
        }
        if (data.plate && this.buses.some((x) => x.id !== b.id && x.plate === data.plate)) {
          throw uniqueError(["plate"]);
        }
        if (
          data.assignedDriverId &&
          this.buses.some((x) => x.id !== b.id && x.assignedDriverId === data.assignedDriverId)
        ) {
          throw uniqueError(["assignedDriverId"]);
        }
        Object.assign(b, data, { updatedAt: new Date() });
        return this.hydrateBus(b, include);
      },
      deleteMany: async ({ where }: { where: { id: string } }) => {
        const before = this.buses.length;
        this.buses = this.buses.filter((b) => b.id !== where.id);
        return { count: before - this.buses.length };
      },
    },

    studentAssignment: {
      findUnique: async ({ where }: { where: { studentId: string } }) => {
        const a = this.studentAssignments.find((x) => x.studentId === where.studentId);
        return a ? { ...a } : null;
      },
      findMany: async ({ where }: { where?: { busId?: string } } = {}) =>
        this.studentAssignments
          .filter((a) => (where?.busId ? a.busId === where.busId : true))
          .map((a) => ({ ...a })),
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { studentId: string };
        update: { busId: string; routeId: string; stopId: string };
        create: { studentId: string; busId: string; routeId: string; stopId: string };
      }) => {
        let a = this.studentAssignments.find((x) => x.studentId === where.studentId);
        const now = new Date();
        if (a) {
          Object.assign(a, update, { updatedAt: now });
        } else {
          a = {
            id: crypto.randomUUID(),
            studentId: create.studentId,
            busId: create.busId,
            routeId: create.routeId,
            stopId: create.stopId,
            assignedAt: now,
            updatedAt: now,
          };
          this.studentAssignments.push(a);
        }
        const bus = this.buses.find((b) => b.id === a.busId)!;
        const route = this.routes.find((r) => r.id === a.routeId)!;
        const stop = this.stops.find((s) => s.id === a.stopId)!;
        return {
          ...a,
          bus: { id: bus.id, number: bus.number, plate: bus.plate },
          route: { id: route.id, name: route.name },
          stop: {
            id: stop.id,
            name: stop.name,
            sequence: stop.sequence,
            latitude: stop.latitude,
            longitude: stop.longitude,
          },
        };
      },
      deleteMany: async ({ where }: { where: { studentId: string } }) => {
        const before = this.studentAssignments.length;
        this.studentAssignments = this.studentAssignments.filter(
          (a) => a.studentId !== where.studentId,
        );
        return { count: before - this.studentAssignments.length };
      },
      count: async ({
        where,
      }: { where?: { busId?: string; routeId?: string; stopId?: string } } = {}) =>
        this.studentAssignments.filter(
          (a) =>
            (where?.busId === undefined || a.busId === where.busId) &&
            (where?.routeId === undefined || a.routeId === where.routeId) &&
            (where?.stopId === undefined || a.stopId === where.stopId),
        ).length,
    },

    trip: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const t = this.trips.find((x) => x.id === where.id);
        return t ? this.hydrateTrip(t) : null;
      },
      findFirst: async ({ where }: { where?: Record<string, unknown> }) => {
        const list = this.trips
          .filter((t) => this.matchTrip(t, where))
          .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
        return list[0] ? this.hydrateTrip(list[0]) : null;
      },
      findMany: async ({
        where,
        skip = 0,
        take,
      }: {
        where?: Record<string, unknown>;
        skip?: number;
        take?: number;
      } = {}) => {
        const list = this.trips
          .filter((t) => this.matchTrip(t, where))
          .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((t) => this.hydrateTrip(t));
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) =>
        this.trips.filter((t) => this.matchTrip(t, where)).length,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const trip: Trip = {
          id: crypto.randomUUID(),
          busId: String(data.busId),
          driverId: String(data.driverId),
          routeId: String(data.routeId),
          status: (data.status as Trip["status"]) ?? "ON_ROUTE",
          previousActiveStatus: null,
          direction: (data.direction as Trip["direction"]) ?? "PICKUP",
          boardedCount: 0,
          latestLatitude: null,
          latestLongitude: null,
          latestAccuracyM: null,
          lastLocationAt: null,
          currentStopIndex: Number(data.currentStopIndex ?? 0),
          nextStopIndex: (data.nextStopIndex as number | null | undefined) ?? null,
          distToNextM: null,
          etaMin: null,
          estimatedSpeedMps: null,
          startedAt: now,
          endedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        this.trips.push(trip);
        return this.hydrateTrip(trip);
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<Trip> }) => {
        const t = this.trips.find((x) => x.id === where.id);
        if (!t) throw notFoundError();
        Object.assign(t, data, { updatedAt: new Date() });
        return this.hydrateTrip(t);
      },
    },

    locationPing: {
      create: async ({
        data,
      }: {
        data: {
          tripId: string;
          latitude: number;
          longitude: number;
          accuracyM: number;
          recordedAt?: Date;
        };
      }) => {
        const ping: LocationPing = {
          id: crypto.randomUUID(),
          tripId: data.tripId,
          latitude: data.latitude,
          longitude: data.longitude,
          accuracyM: data.accuracyM,
          recordedAt: data.recordedAt ?? new Date(),
        };
        this.locationPings.push(ping);
        return { ...ping };
      },
      deleteMany: async ({ where }: { where?: { recordedAt?: unknown } } = {}) => {
        const before = this.locationPings.length;
        this.locationPings = this.locationPings.filter(
          (p) => !matchDateFilter(p.recordedAt, where?.recordedAt),
        );
        return { count: before - this.locationPings.length };
      },
    },

    pickupRequest: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const r = this.pickupRequests.find((x) => x.id === where.id);
        return r ? this.hydratePickup(r) : null;
      },
      findFirst: async ({ where }: { where?: Record<string, unknown> }) => {
        const r = this.pickupRequests.find((x) => this.matchPickup(x, where));
        return r ? this.hydratePickup(r) : null;
      },
      findMany: async ({
        where,
        orderBy,
      }: {
        where?: Record<string, unknown>;
        orderBy?: { createdAt?: "asc" | "desc" };
      } = {}) => {
        const dir = orderBy?.createdAt === "asc" ? 1 : -1;
        return this.pickupRequests
          .filter((x) => this.matchPickup(x, where))
          .sort((a, b) => dir * (a.createdAt.getTime() - b.createdAt.getTime()))
          .map((r) => this.hydratePickup(r));
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) =>
        this.pickupRequests.filter((x) => this.matchPickup(x, where)).length,
      create: async ({
        data,
      }: {
        data: {
          studentId: string;
          tripId: string;
          stopId: string;
          status?: PickupRequest["status"];
          expiresAt: Date;
        };
      }) => {
        const now = new Date();
        const pr: PickupRequest = {
          id: crypto.randomUUID(),
          studentId: data.studentId,
          tripId: data.tripId,
          stopId: data.stopId,
          status: data.status ?? "PENDING",
          createdAt: now,
          expiresAt: data.expiresAt,
          monitoringAt: null,
          preparedAt: null,
          announcedAt: null,
          respondedAt: null,
          completedAt: null,
          updatedAt: now,
        };
        this.pickupRequests.push(pr);
        return this.hydratePickup(pr);
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<PickupRequest> }) => {
        const r = this.pickupRequests.find((x) => x.id === where.id);
        if (!r) throw notFoundError();
        Object.assign(r, data, { updatedAt: new Date() });
        return this.hydratePickup(r);
      },
    },

    voiceAnnouncement: {
      findUnique: async ({
        where,
      }: {
        where: {
          id?: string;
          pickupRequestId_language?: { pickupRequestId: string; language: VoiceLanguage };
        };
      }) => {
        const row = this.voiceAnnouncements.find((v) => {
          if (where.id !== undefined) return v.id === where.id;
          if (where.pickupRequestId_language) {
            return (
              v.pickupRequestId === where.pickupRequestId_language.pickupRequestId &&
              v.language === where.pickupRequestId_language.language
            );
          }
          return false;
        });
        return row ? this.hydrateVoice(row) : null;
      },
      findMany: async ({ where }: { where?: { tripId?: string } } = {}) =>
        this.voiceAnnouncements
          .filter((v) => (where?.tripId ? v.tripId === where.tripId : true))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((v) => this.hydrateVoice(v)),
      create: async ({
        data,
      }: {
        data: {
          tripId: string;
          pickupRequestId: string;
          language: VoiceLanguage;
          announcementText: string;
          triggerDistanceM: number;
          status: VoiceAnnouncement["status"];
        };
      }) => {
        if (
          this.voiceAnnouncements.some(
            (v) => v.pickupRequestId === data.pickupRequestId && v.language === data.language,
          )
        ) {
          throw uniqueError(["pickupRequestId", "language"]);
        }
        const row: VoiceAnnouncement = {
          id: crypto.randomUUID(),
          tripId: data.tripId,
          pickupRequestId: data.pickupRequestId,
          language: data.language,
          announcementText: data.announcementText,
          triggerDistanceM: data.triggerDistanceM,
          status: data.status,
          createdAt: new Date(),
        };
        this.voiceAnnouncements.push(row);
        return this.hydrateVoice(row);
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<VoiceAnnouncement>;
      }) => {
        const row = this.voiceAnnouncements.find((v) => v.id === where.id);
        if (!row) throw notFoundError();
        Object.assign(row, data);
        return this.hydrateVoice(row);
      },
    },

    notification: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const n = this.notifications.find((x) => x.id === where.id);
        return n ? { ...n } : null;
      },
      findMany: async ({
        where,
        skip = 0,
        take,
      }: {
        where?: { userId?: string; isRead?: boolean };
        skip?: number;
        take?: number;
      } = {}) => {
        const list = this.notifications
          .filter(
            (n) =>
              (where?.userId === undefined || n.userId === where.userId) &&
              (where?.isRead === undefined || n.isRead === where.isRead),
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((n) => ({ ...n }));
      },
      count: async ({ where }: { where?: { userId?: string; isRead?: boolean } } = {}) =>
        this.notifications.filter(
          (n) =>
            (where?.userId === undefined || n.userId === where.userId) &&
            (where?.isRead === undefined || n.isRead === where.isRead),
        ).length,
      create: async ({
        data,
      }: {
        data: { userId: string; title: string; message: string; type: Notification["type"] };
      }) => {
        const n: Notification = {
          id: crypto.randomUUID(),
          userId: data.userId,
          title: data.title,
          message: data.message,
          type: data.type,
          isRead: false,
          createdAt: new Date(),
        };
        this.notifications.push(n);
        return { ...n };
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<Notification> }) => {
        const n = this.notifications.find((x) => x.id === where.id);
        if (!n) throw notFoundError();
        Object.assign(n, data);
        return { ...n };
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { userId?: string; isRead?: boolean };
        data: Partial<Notification>;
      }) => {
        let count = 0;
        for (const n of this.notifications) {
          if (
            (where.userId === undefined || n.userId === where.userId) &&
            (where.isRead === undefined || n.isRead === where.isRead)
          ) {
            Object.assign(n, data);
            count += 1;
          }
        }
        return { count };
      },
    },
  };
}

export const mockStore = new MockPrismaStore();
export const mockPrisma = mockStore.client;
