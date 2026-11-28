import type { Notification, NotificationType, PickupRequestStatus } from "@prisma/client";
import { getEnv } from "../../config/env";
import { prisma } from "../../config/prisma";
import { ForbiddenError, NotFoundError } from "../../shared/utils/errors";
import { appEvents } from "../../shared/utils/events";
import { haversineMeters } from "../../shared/utils/geo";

interface TripStopAlertInput {
  id: string;
  busId: string;
  status: string;
  direction: string;
  latestLatitude: number | null;
  latestLongitude: number | null;
  bus: { number: string };
  route: {
    name: string;
    stops: Array<{ id: string; name: string; latitude: number; longitude: number }>;
  };
}

interface PickupNotificationInput {
  studentId: string;
  status: PickupRequestStatus;
  stop?: { name: string };
}

// Deduplicate trip proximity alerts per (tripId:studentId:kind) during server runtime
const sentProximityAlerts = new Set<string>();

export const notificationsService = {
  resetProximityAlertCacheForTests(): void {
    sentProximityAlerts.clear();
  },

  async notifyUser(input: {
    userId: string;
    title: string;
    message: string;
    type: NotificationType;
  }): Promise<Notification> {
    const notification = await prisma.notification.create({ data: input });
    const unreadCount = await prisma.notification.count({
      where: { userId: input.userId, isRead: false },
    });
    appEvents.emit("notification:created", {
      userId: input.userId,
      notification,
      unreadCount,
    });
    return notification;
  },

  async notifyTripStarted(
    trip: Pick<TripStopAlertInput, "busId" | "direction" | "bus" | "route">,
  ): Promise<void> {
    const rows = await prisma.studentAssignment.findMany({
      where: { busId: trip.busId },
      select: { studentId: true },
    });

    await Promise.all(
      rows.map(({ studentId }) =>
        this.notifyUser({
          userId: studentId,
          title: `Bus ${trip.bus.number} started`,
          message: `Your bus (${trip.route.name}) has started its ${trip.direction.toLowerCase()} trip.`,
          type: "TRIP_STARTED",
        }),
      ),
    );
  },

  async evaluateStudentStopAlerts(trip: TripStopAlertInput): Promise<void> {
    if (
      trip.status === "COMPLETED" ||
      trip.latestLatitude === null ||
      trip.latestLongitude === null
    ) {
      return;
    }

    const env = getEnv();
    const assignments = await prisma.studentAssignment.findMany({
      where: { busId: trip.busId },
      select: { studentId: true, stopId: true },
    });
    const pos = { lat: trip.latestLatitude, lng: trip.latestLongitude };

    for (const a of assignments) {
      const stop = trip.route.stops.find((s) => s.id === a.stopId);
      if (!stop) continue;

      const distM = haversineMeters(pos, { lat: stop.latitude, lng: stop.longitude });

      if (distM <= 150) {
        const arrivedKey = `${trip.id}:${a.studentId}:ARRIVED`;
        if (!sentProximityAlerts.has(arrivedKey)) {
          sentProximityAlerts.add(arrivedKey);
          sentProximityAlerts.add(`${trip.id}:${a.studentId}:APPROACHING`);
          await this.notifyUser({
            userId: a.studentId,
            title: `Bus ${trip.bus.number} arrived at ${stop.name}`,
            message: `Your bus has arrived at your stop (${stop.name}).`,
            type: "BUS_ARRIVED",
          });
        }
      } else if (distM <= env.AI_TRIGGER_DISTANCE_M) {
        const approachKey = `${trip.id}:${a.studentId}:APPROACHING`;
        if (!sentProximityAlerts.has(approachKey)) {
          sentProximityAlerts.add(approachKey);
          await this.notifyUser({
            userId: a.studentId,
            title: `Bus ${trip.bus.number} approaching ${stop.name}`,
            message: `Your bus is about ${Math.round(distM)}m away from ${stop.name}.`,
            type: "BUS_APPROACHING",
          });
        }
      }
    }
  },

  async notifyPickupRequestSubmitted(req: PickupNotificationInput): Promise<void> {
    const stopName = req.stop?.name ?? "your selected stop";
    await this.notifyUser({
      userId: req.studentId,
      title: "Pickup request submitted",
      message: `Your missed-bus request at ${stopName} is pending driver review.`,
      type: "REQUEST_SUBMITTED",
    });
  },

  async notifyPickupRequestUpdated(req: PickupNotificationInput): Promise<void> {
    const stopName = req.stop?.name ?? "the selected stop";
    const map: Partial<
      Record<PickupRequestStatus, { type: NotificationType; title: string; message: string }>
    > = {
      ACCEPTED: {
        type: "REQUEST_ACCEPTED",
        title: "Pickup request accepted",
        message: `The driver accepted your pickup request at ${stopName}.`,
      },
      REJECTED: {
        type: "REQUEST_REJECTED",
        title: "Pickup request rejected",
        message: `The driver could not accept your pickup request at ${stopName}.`,
      },
      COMPLETED: {
        type: "REQUEST_COMPLETED",
        title: "Pickup completed",
        message: `Your pickup request at ${stopName} has been marked completed.`,
      },
      EXPIRED: {
        type: "REQUEST_EXPIRED",
        title: "Pickup request expired",
        message: `Your pickup request at ${stopName} expired without pickup.`,
      },
    };

    const meta = map[req.status];
    if (!meta) return;
    await this.notifyUser({
      userId: req.studentId,
      title: meta.title,
      message: meta.message,
      type: meta.type,
    });
  },

  async listForUser(userId: string, page: number, limit: number) {
    const [total, unreadCount, notifications] = await prisma.$transaction([
      prisma.notification.count({ where: { userId } }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      notifications,
      unreadCount,
      total,
      page,
      limit,
    };
  },

  getUnreadCount(userId: string): Promise<number> {
    return prisma.notification.count({ where: { userId, isRead: false } });
  },

  async markRead(userId: string, notificationId: string): Promise<Notification> {
    const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
    if (!existing) throw new NotFoundError("Notification not found.");
    if (existing.userId !== userId) {
      throw new ForbiddenError("You can only update your own notifications.");
    }
    return prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  },

  async markAllRead(userId: string): Promise<number> {
    const res = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return res.count;
  },
};
