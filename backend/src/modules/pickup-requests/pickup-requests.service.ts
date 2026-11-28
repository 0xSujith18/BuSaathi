import type { PickupRequestStatus } from "@prisma/client";
import { getEnv } from "../../config/env";
import { prisma } from "../../config/prisma";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/utils/errors";
import { appEvents } from "../../shared/utils/events";
import { notificationsService } from "../notifications/notifications.service";
import { studentsService } from "../students/students.service";
import { tripsService } from "../trips/trips.service";
import { geofenceService } from "./geofence.service";
import {
  ACTIVE_PICKUP_STATUSES,
  assertValidPickupTransition,
  mapPickupRequest,
  pickupInclude,
  type PickupRequestDto,
} from "./pickup-requests.state-machine";

export type { PickupRequestDto };

function emitPickupEvent(event: "pickup:created" | "pickup:updated", req: PickupRequestDto): void {
  if (req.trip) {
    appEvents.emit(event, {
      busId: req.trip.busId,
      studentId: req.studentId,
      request: req,
    });
  }
}

export const pickupRequestsService = {
  async createPickupRequest(
    studentId: string,
    input: { stopId: string; tripId?: string },
  ): Promise<PickupRequestDto> {
    const student = await studentsService.findStudentById(studentId);
    if (!student) throw new NotFoundError("Student account not found.");
    if (!student.assignment) {
      throw new BadRequestError(
        "No bus or route is assigned to your account. Contact the transport office.",
      );
    }

    const activeTrip = await tripsService.findActiveTripByBusId(student.assignment.busId);
    if (!activeTrip || activeTrip.status === "COMPLETED") {
      throw new BadRequestError("No active trip is currently running for your assigned bus.");
    }
    if (input.tripId && input.tripId !== activeTrip.id) {
      throw new BadRequestError("Requested trip does not match your assigned bus's active trip.");
    }

    const stopBelongsToRoute = activeTrip.route.stops.some((s) => s.id === input.stopId);
    if (!stopBelongsToRoute) {
      throw new BadRequestError("Selected stop does not belong to your assigned route.");
    }

    const existing = await prisma.pickupRequest.findFirst({
      where: {
        studentId,
        tripId: activeTrip.id,
        status: { in: ACTIVE_PICKUP_STATUSES },
      },
    });
    if (existing) {
      throw new ConflictError("You already have an active pickup request for this trip.");
    }

    const expiresAt = new Date(Date.now() + getEnv().REQUEST_EXPIRY_MINUTES * 60_000);
    const createdRow = await prisma.pickupRequest.create({
      data: {
        studentId,
        tripId: activeTrip.id,
        stopId: input.stopId,
        status: "PENDING",
        expiresAt,
      },
      include: pickupInclude,
    });
    const created = mapPickupRequest(createdRow);

    emitPickupEvent("pickup:created", created);
    await notificationsService.notifyPickupRequestSubmitted(created);

    // Evaluate immediately in case the bus is already within geofence thresholds
    await geofenceService.evaluateTripLocation(activeTrip);
    const latest = await prisma.pickupRequest.findUnique({
      where: { id: created.id },
      include: pickupInclude,
    });
    return latest ? mapPickupRequest(latest) : created;
  },

  async listStudentRequests(studentId: string): Promise<PickupRequestDto[]> {
    const rows = await prisma.pickupRequest.findMany({
      where: { studentId },
      include: pickupInclude,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapPickupRequest);
  },

  async getStudentRequestById(studentId: string, id: string): Promise<PickupRequestDto> {
    const row = await prisma.pickupRequest.findUnique({ where: { id }, include: pickupInclude });
    if (!row) throw new NotFoundError("Pickup request not found.");
    const req = mapPickupRequest(row);
    if (req.studentId !== studentId) {
      throw new ForbiddenError("You can only view your own pickup requests.");
    }
    return req;
  },

  async cancelStudentRequest(studentId: string, id: string): Promise<PickupRequestDto> {
    const row = await prisma.pickupRequest.findUnique({ where: { id }, include: pickupInclude });
    if (!row) throw new NotFoundError("Pickup request not found.");
    if (row.studentId !== studentId) {
      throw new ForbiddenError("You can only cancel your own pickup requests.");
    }

    assertValidPickupTransition(row.status, "CANCELLED");
    const updatedRow = await prisma.pickupRequest.update({
      where: { id },
      data: { status: "CANCELLED" },
      include: pickupInclude,
    });
    const updated = mapPickupRequest(updatedRow);

    emitPickupEvent("pickup:updated", updated);
    await notificationsService.notifyPickupRequestUpdated(updated);
    return updated;
  },

  async listDriverRequests(driverId: string, tripId?: string): Promise<PickupRequestDto[]> {
    let targetTripId = tripId;
    if (targetTripId) {
      const trip = await tripsService.findTripById(targetTripId);
      if (!trip) throw new NotFoundError("Trip not found.");
      if (trip.driverId !== driverId) {
        throw new ForbiddenError("You can only inspect requests for your own trip.");
      }
    } else {
      const active = await tripsService.findActiveTripByDriverId(driverId);
      if (!active) return [];
      targetTripId = active.id;
    }

    const rows = await prisma.pickupRequest.findMany({
      where: { tripId: targetTripId },
      include: pickupInclude,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapPickupRequest);
  },

  async transitionDriverRequest(
    driverId: string,
    requestId: string,
    targetStatus: Extract<
      PickupRequestStatus,
      "ACKNOWLEDGED" | "ACCEPTED" | "REJECTED" | "COMPLETED"
    >,
  ): Promise<PickupRequestDto> {
    const row = await prisma.pickupRequest.findUnique({
      where: { id: requestId },
      include: pickupInclude,
    });
    if (!row) throw new NotFoundError("Pickup request not found.");

    const trip = await tripsService.findTripById(row.tripId);
    if (!trip) throw new NotFoundError("Associated trip not found.");
    if (trip.driverId !== driverId) {
      throw new ForbiddenError("You can only respond to pickup requests on your own trip.");
    }
    if (trip.status === "COMPLETED" && targetStatus !== "COMPLETED") {
      throw new ConflictError("Cannot respond to requests on a completed trip.");
    }

    const now = new Date();
    if (
      row.expiresAt <= now &&
      ["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED"].includes(row.status)
    ) {
      const expiredRow = await prisma.pickupRequest.update({
        where: { id: row.id },
        data: { status: "EXPIRED" },
        include: pickupInclude,
      });
      const expired = mapPickupRequest(expiredRow);
      emitPickupEvent("pickup:updated", expired);
      await notificationsService.notifyPickupRequestUpdated(expired);
      throw new ConflictError("Pickup request has already expired.");
    }

    assertValidPickupTransition(row.status, targetStatus);

    const updatedRow = await prisma.pickupRequest.update({
      where: { id: row.id },
      data: {
        status: targetStatus,
        ...(targetStatus === "ACKNOWLEDGED" ||
        targetStatus === "ACCEPTED" ||
        targetStatus === "REJECTED"
          ? { respondedAt: now }
          : {}),
        ...(targetStatus === "COMPLETED" ? { completedAt: now } : {}),
      },
      include: pickupInclude,
    });
    const updated = mapPickupRequest(updatedRow);

    emitPickupEvent("pickup:updated", updated);
    await notificationsService.notifyPickupRequestUpdated(updated);
    return updated;
  },

  async expireOverdueRequests(now = new Date()): Promise<PickupRequestDto[]> {
    const overdue = await prisma.pickupRequest.findMany({
      where: {
        status: { in: ["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED"] },
        expiresAt: { lte: now },
      },
      include: pickupInclude,
    });

    const expired: PickupRequestDto[] = [];
    for (const r of overdue) {
      const updatedRow = await prisma.pickupRequest.update({
        where: { id: r.id },
        data: { status: "EXPIRED" },
        include: pickupInclude,
      });
      const dto = mapPickupRequest(updatedRow);
      expired.push(dto);
      emitPickupEvent("pickup:updated", dto);
      await notificationsService.notifyPickupRequestUpdated(dto);
    }
    return expired;
  },
};
