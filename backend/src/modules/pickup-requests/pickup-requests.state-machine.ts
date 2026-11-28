import type { PickupRequestStatus, Prisma } from "@prisma/client";
import { ConflictError } from "../../shared/utils/errors";

export const ACTIVE_PICKUP_STATUSES: PickupRequestStatus[] = [
  "PENDING",
  "MONITORING",
  "ANNOUNCED",
  "ACKNOWLEDGED",
  "ACCEPTED",
];

const ALLOWED_TRANSITIONS: Record<PickupRequestStatus, PickupRequestStatus[]> = {
  PENDING: [
    "MONITORING",
    "ANNOUNCED",
    "ACKNOWLEDGED",
    "ACCEPTED",
    "REJECTED",
    "CANCELLED",
    "EXPIRED",
  ],
  MONITORING: ["ANNOUNCED", "ACKNOWLEDGED", "ACCEPTED", "REJECTED", "CANCELLED", "EXPIRED"],
  ANNOUNCED: ["ACKNOWLEDGED", "ACCEPTED", "REJECTED", "CANCELLED", "EXPIRED"],
  ACKNOWLEDGED: ["ACCEPTED", "REJECTED", "COMPLETED", "CANCELLED", "EXPIRED"],
  ACCEPTED: ["COMPLETED", "CANCELLED"],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
  EXPIRED: [],
};

export function canTransitionPickupStatus(
  from: PickupRequestStatus,
  to: PickupRequestStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidPickupTransition(
  from: PickupRequestStatus,
  to: PickupRequestStatus,
): void {
  if (!canTransitionPickupStatus(from, to)) {
    throw new ConflictError(`Cannot transition pickup request from ${from} to ${to}.`);
  }
}

export interface PickupRequestDto {
  id: string;
  studentId: string;
  tripId: string;
  stopId: string;
  status: PickupRequestStatus;
  createdAt: Date;
  expiresAt: Date;
  monitoringAt: Date | null;
  preparedAt: Date | null;
  announcedAt: Date | null;
  respondedAt: Date | null;
  completedAt: Date | null;
  updatedAt: Date;
  student?: {
    id: string;
    name: string;
    registerNumber?: string;
    department?: string;
    year?: number;
    phone?: string;
  };
  stop?: {
    id: string;
    name: string;
    sequence: number;
    latitude: number;
    longitude: number;
  };
  trip?: {
    id: string;
    busId: string;
    busNumber: string;
    driverId: string;
    routeId: string;
    routeName: string;
    status: string;
  };
}

export const pickupInclude = {
  student: {
    select: {
      id: true,
      name: true,
      registerNumber: true,
      department: true,
      year: true,
      phone: true,
    },
  },
  stop: {
    select: {
      id: true,
      name: true,
      sequence: true,
      latitude: true,
      longitude: true,
    },
  },
  trip: {
    select: {
      id: true,
      busId: true,
      driverId: true,
      routeId: true,
      status: true,
      bus: { select: { number: true } },
      route: { select: { name: true } },
    },
  },
} satisfies Prisma.PickupRequestInclude;

type PickupPayload = Prisma.PickupRequestGetPayload<{ include: typeof pickupInclude }>;

export function mapPickupRequest(r: PickupPayload): PickupRequestDto {
  return {
    id: r.id,
    studentId: r.studentId,
    tripId: r.tripId,
    stopId: r.stopId,
    status: r.status,
    createdAt: r.createdAt,
    expiresAt: r.expiresAt,
    monitoringAt: r.monitoringAt,
    preparedAt: r.preparedAt,
    announcedAt: r.announcedAt,
    respondedAt: r.respondedAt,
    completedAt: r.completedAt,
    updatedAt: r.updatedAt,
    student: {
      id: r.student.id,
      name: r.student.name,
      registerNumber: r.student.registerNumber ?? undefined,
      department: r.student.department ?? undefined,
      year: r.student.year ?? undefined,
      phone: r.student.phone ?? undefined,
    },
    stop: r.stop,
    trip: {
      id: r.trip.id,
      busId: r.trip.busId,
      busNumber: r.trip.bus.number,
      driverId: r.trip.driverId,
      routeId: r.trip.routeId,
      routeName: r.trip.route.name,
      status: r.trip.status,
    },
  };
}
