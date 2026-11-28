import { prisma } from "../../config/prisma";

export interface DateRangeFilter {
  from?: Date;
  to?: Date;
}

export interface DashboardMetricsDto {
  totalStudents: number;
  totalDrivers: number;
  totalBuses: number;
  totalRoutes: number;
  activeTrips: number;
  pickupRequests: number;
  completedTrips: number;
}

export interface OverviewReportDto {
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
  busUtilization: {
    busNumber: string;
    capacity: number;
    assignedStudents: number;
    utilizationPct: number;
  }[];
}

export function buildOverviewFromRaw(input: {
  trips: {
    id: string;
    busId: string;
    status: string;
    boardedCount: number;
    startedAt: Date;
    endedAt: Date | null;
  }[];
  requests: { status: string }[];
  buses: { id: string; number: string; capacity: number; assignedStudents: number }[];
}): OverviewReportDto {
  const completedTrips = input.trips.filter((t) => t.status === "COMPLETED");
  const durations = completedTrips
    .filter((t) => t.endedAt)
    .map((t) => Math.max(1, Math.round((t.endedAt!.getTime() - t.startedAt.getTime()) / 60_000)));
  const avgTripDurationMin = durations.length
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : 0;

  const byDayMap = new Map<string, { date: string; total: number; completed: number }>();
  for (const t of input.trips) {
    const date = t.startedAt.toISOString().slice(0, 10);
    const entry = byDayMap.get(date) ?? { date, total: 0, completed: 0 };
    entry.total += 1;
    if (t.status === "COMPLETED") entry.completed += 1;
    byDayMap.set(date, entry);
  }

  const reqStatusMap = new Map<string, number>();
  for (const r of input.requests) {
    reqStatusMap.set(r.status, (reqStatusMap.get(r.status) ?? 0) + 1);
  }

  const acceptedCount = input.requests.filter(
    (r) => r.status === "ACCEPTED" || r.status === "COMPLETED",
  ).length;

  return {
    summary: {
      totalTrips: input.trips.length,
      completedTrips: completedTrips.length,
      completionRatePct: input.trips.length
        ? Math.round((completedTrips.length / input.trips.length) * 100)
        : 0,
      totalPickupRequests: input.requests.length,
      acceptedPickupRequests: acceptedCount,
      avgTripDurationMin,
    },
    tripsByDay: Array.from(byDayMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    requestsByStatus: Array.from(reqStatusMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
    busUtilization: input.buses.map((b) => ({
      busNumber: b.number,
      capacity: b.capacity,
      assignedStudents: b.assignedStudents,
      utilizationPct: b.capacity > 0 ? Math.round((b.assignedStudents / b.capacity) * 100) : 0,
    })),
  };
}

function buildDateWhere(range: DateRangeFilter) {
  if (!range.from && !range.to) return undefined;
  return {
    ...(range.from ? { gte: range.from } : {}),
    ...(range.to ? { lte: range.to } : {}),
  };
}

export const reportsService = {
  async getDashboardMetrics(): Promise<DashboardMetricsDto> {
    const [
      totalStudents,
      totalDrivers,
      totalBuses,
      totalRoutes,
      activeTrips,
      pickupRequests,
      completedTrips,
    ] = await prisma.$transaction([
      prisma.user.count({ where: { role: "STUDENT", isActive: true } }),
      prisma.user.count({ where: { role: "DRIVER", isActive: true } }),
      prisma.bus.count({ where: { isActive: true } }),
      prisma.route.count({ where: { isActive: true } }),
      prisma.trip.count({ where: { status: { not: "COMPLETED" } } }),
      prisma.pickupRequest.count(),
      prisma.trip.count({ where: { status: "COMPLETED" } }),
    ]);

    return {
      totalStudents,
      totalDrivers,
      totalBuses,
      totalRoutes,
      activeTrips,
      pickupRequests,
      completedTrips,
    };
  },

  async getOverviewReport(range: DateRangeFilter): Promise<OverviewReportDto> {
    const dateWhere = buildDateWhere(range);
    const [trips, requests, buses] = await prisma.$transaction([
      prisma.trip.findMany({
        where: dateWhere ? { startedAt: dateWhere } : undefined,
        select: {
          id: true,
          busId: true,
          status: true,
          boardedCount: true,
          startedAt: true,
          endedAt: true,
        },
      }),
      prisma.pickupRequest.findMany({
        where: dateWhere ? { createdAt: dateWhere } : undefined,
        select: { status: true },
      }),
      prisma.bus.findMany({
        select: {
          id: true,
          number: true,
          capacity: true,
          _count: { select: { studentAssignments: true } },
        },
        orderBy: { number: "asc" },
      }),
    ]);

    return buildOverviewFromRaw({
      trips,
      requests,
      buses: buses.map((b) => ({
        id: b.id,
        number: b.number,
        capacity: b.capacity,
        assignedStudents: b._count.studentAssignments,
      })),
    });
  },

  async getTripsReport(range: DateRangeFilter) {
    const dateWhere = buildDateWhere(range);
    const trips = await prisma.trip.findMany({
      where: dateWhere ? { startedAt: dateWhere } : undefined,
      include: {
        bus: { select: { number: true } },
        driver: { select: { name: true } },
        route: { select: { name: true } },
      },
      orderBy: { startedAt: "desc" },
    });

    const completed = trips.filter((t) => t.status === "COMPLETED");
    const durations = completed
      .filter((t) => t.endedAt)
      .map((t) => Math.max(1, Math.round((t.endedAt!.getTime() - t.startedAt.getTime()) / 60_000)));

    const statusCounts = new Map<string, number>();
    const routeStats = new Map<
      string,
      { routeName: string; tripCount: number; boardedSum: number }
    >();

    for (const t of trips) {
      statusCounts.set(t.status, (statusCounts.get(t.status) ?? 0) + 1);
      const rStat = routeStats.get(t.route.name) ?? {
        routeName: t.route.name,
        tripCount: 0,
        boardedSum: 0,
      };
      rStat.tripCount += 1;
      rStat.boardedSum += t.boardedCount;
      routeStats.set(t.route.name, rStat);
    }

    return {
      totals: {
        total: trips.length,
        completed: completed.length,
        active: trips.length - completed.length,
      },
      avgDurationMin: durations.length
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : 0,
      byStatus: Array.from(statusCounts.entries()).map(([status, count]) => ({ status, count })),
      byRoute: Array.from(routeStats.values()).map((r) => ({
        routeName: r.routeName,
        tripCount: r.tripCount,
        avgBoarded: Math.round(r.boardedSum / r.tripCount),
      })),
      recent: trips.slice(0, 20).map((t) => ({
        id: t.id,
        busNumber: t.bus.number,
        driverName: t.driver.name,
        routeName: t.route.name,
        status: t.status,
        boardedCount: t.boardedCount,
        startedAt: t.startedAt,
        endedAt: t.endedAt,
        durationMin: t.endedAt
          ? Math.max(1, Math.round((t.endedAt.getTime() - t.startedAt.getTime()) / 60_000))
          : null,
      })),
    };
  },

  async getBusesReport(range: DateRangeFilter) {
    const dateWhere = buildDateWhere(range);
    const buses = await prisma.bus.findMany({
      include: {
        _count: { select: { studentAssignments: true } },
        trips: {
          where: dateWhere ? { startedAt: dateWhere } : undefined,
          select: { status: true, boardedCount: true },
        },
      },
      orderBy: { number: "asc" },
    });

    return {
      buses: buses.map((b) => {
        const totalTrips = b.trips.length;
        const completedTrips = b.trips.filter((t) => t.status === "COMPLETED").length;
        const boardedSum = b.trips.reduce((acc, t) => acc + t.boardedCount, 0);
        return {
          busId: b.id,
          busNumber: b.number,
          plate: b.plate,
          capacity: b.capacity,
          assignedStudents: b._count.studentAssignments,
          utilizationPct:
            b.capacity > 0 ? Math.round((b._count.studentAssignments / b.capacity) * 100) : 0,
          totalTrips,
          completedTrips,
          avgBoarded: totalTrips > 0 ? Math.round(boardedSum / totalTrips) : 0,
        };
      }),
    };
  },

  async getStudentsReport() {
    const students = await prisma.user.findMany({
      where: { role: "STUDENT" },
      include: {
        studentAssignment: {
          include: { route: { select: { name: true } } },
        },
      },
    });

    const deptMap = new Map<string, number>();
    const yearMap = new Map<number, number>();
    const routeMap = new Map<string, number>();
    let assigned = 0;

    for (const s of students) {
      const dept = s.department ?? "Unspecified";
      deptMap.set(dept, (deptMap.get(dept) ?? 0) + 1);
      if (s.year) yearMap.set(s.year, (yearMap.get(s.year) ?? 0) + 1);
      if (s.studentAssignment) {
        assigned += 1;
        const rName = s.studentAssignment.route.name;
        routeMap.set(rName, (routeMap.get(rName) ?? 0) + 1);
      }
    }

    return {
      total: students.length,
      assigned,
      unassigned: students.length - assigned,
      byDepartment: Array.from(deptMap.entries()).map(([department, count]) => ({
        department,
        count,
      })),
      byYear: Array.from(yearMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([year, count]) => ({ year, count })),
      byRoute: Array.from(routeMap.entries()).map(([routeName, count]) => ({
        routeName,
        count,
      })),
    };
  },
};
