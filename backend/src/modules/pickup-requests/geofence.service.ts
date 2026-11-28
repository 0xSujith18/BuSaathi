import { getEnv } from "../../config/env";
import { prisma } from "../../config/prisma";
import { appEvents } from "../../shared/utils/events";
import { haversineMeters } from "../../shared/utils/geo";
import { announcementsService } from "../announcements/announcements.service";
import { notificationsService } from "../notifications/notifications.service";
import type { TripWithRelations } from "../trips/trips.service";
import {
  ACTIVE_PICKUP_STATUSES,
  mapPickupRequest,
  pickupInclude,
} from "./pickup-requests.state-machine";

function emitPickupUpdated(req: ReturnType<typeof mapPickupRequest>) {
  if (req.trip) {
    appEvents.emit("pickup:updated", {
      busId: req.trip.busId,
      studentId: req.studentId,
      request: req,
    });
  }
}

export const geofenceService = {
  async evaluateTripLocation(trip: TripWithRelations, now = new Date()): Promise<void> {
    if (
      trip.status === "COMPLETED" ||
      trip.latestLatitude === null ||
      trip.latestLongitude === null
    ) {
      return;
    }

    const env = getEnv();
    const activeRows = await prisma.pickupRequest.findMany({
      where: {
        tripId: trip.id,
        status: { in: ACTIVE_PICKUP_STATUSES },
      },
      include: pickupInclude,
      orderBy: { createdAt: "asc" },
    });

    for (const row of activeRows) {
      const req = mapPickupRequest(row);

      if (req.expiresAt <= now) {
        if (["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED"].includes(req.status)) {
          const updatedRow = await prisma.pickupRequest.update({
            where: { id: req.id },
            data: { status: "EXPIRED" },
            include: pickupInclude,
          });
          const expired = mapPickupRequest(updatedRow);
          emitPickupUpdated(expired);
          await notificationsService.notifyPickupRequestUpdated(expired);
        }
        continue;
      }

      if (!req.stop) continue;

      const distanceM = Math.round(
        haversineMeters(
          { lat: trip.latestLatitude, lng: trip.latestLongitude },
          { lat: req.stop.latitude, lng: req.stop.longitude },
        ),
      );

      // TRIGGER (<= 500m) — deduplicate via announcedAt
      if (distanceM <= env.AI_TRIGGER_DISTANCE_M) {
        if (!req.announcedAt && (req.status === "PENDING" || req.status === "MONITORING")) {
          const updatedRow = await prisma.pickupRequest.update({
            where: { id: req.id },
            data: {
              status: "ANNOUNCED",
              monitoringAt: req.monitoringAt ?? now,
              preparedAt: req.preparedAt ?? now,
              announcedAt: now,
            },
            include: pickupInclude,
          });
          const updated = mapPickupRequest(updatedRow);
          emitPickupUpdated(updated);
          await notificationsService.notifyPickupRequestUpdated(updated);
          await announcementsService.generateForPickupTrigger(updated, trip, distanceM);
        }
        continue;
      }

      // PREPARE (<= 1000m)
      if (distanceM <= env.AI_PREPARE_DISTANCE_M) {
        if (!req.preparedAt && (req.status === "PENDING" || req.status === "MONITORING")) {
          const updatedRow = await prisma.pickupRequest.update({
            where: { id: req.id },
            data: {
              status: "MONITORING",
              monitoringAt: req.monitoringAt ?? now,
              preparedAt: now,
            },
            include: pickupInclude,
          });
          const updated = mapPickupRequest(updatedRow);
          if (req.status !== "MONITORING") {
            emitPickupUpdated(updated);
            await notificationsService.notifyPickupRequestUpdated(updated);
          }
        }
        continue;
      }

      // MONITOR (<= 2000m)
      if (distanceM <= env.AI_MONITOR_DISTANCE_M) {
        if (!req.monitoringAt && req.status === "PENDING") {
          const updatedRow = await prisma.pickupRequest.update({
            where: { id: req.id },
            data: {
              status: "MONITORING",
              monitoringAt: now,
            },
            include: pickupInclude,
          });
          const updated = mapPickupRequest(updatedRow);
          emitPickupUpdated(updated);
          await notificationsService.notifyPickupRequestUpdated(updated);
        }
      }
    }
  },
};
