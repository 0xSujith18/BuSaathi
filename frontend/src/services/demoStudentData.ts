import type { NotificationItem } from "./notifications";
import type { PickupRequestItem } from "./pickupRequests";
import type { RequestStatusKey } from "@/lib/status";
import { BUSES, DEMO_STUDENT, getRoute } from "./demoFleet";

const demoBus = BUSES.find((bus) => bus.id === DEMO_STUDENT.busId);
if (!demoBus) throw new Error("Demo student bus is missing from the sample fleet.");

const demoRoute = getRoute(demoBus.routeId);
const student = {
  id: "demo-student",
  name: "Demo Student",
  registerNumber: "DEMO0001",
  department: "CSE",
  year: 3,
  phone: "9000000001",
};

const stops = demoRoute.stops.map((stop, index) => ({
  id: `${demoRoute.id}-stop-${index + 1}`,
  name: stop.name,
  sequence: index + 1,
  latitude: stop.lat,
  longitude: stop.lng,
}));

const toRequest = (stopIndex: number, status: PickupRequestItem["status"], minutesAgo: number): PickupRequestItem => {
  const stop = stops[stopIndex];
  if (!stop) throw new Error(`Unknown demo route stop index: ${stopIndex}`);
  const createdAt = new Date(Date.now() - minutesAgo * 60_000);

  return {
    id: `demo-request-${stopIndex}-${minutesAgo}`,
    studentId: student.id,
    tripId: "demo-trip-sece-02",
    stopId: stop.id,
    status,
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + 90 * 60_000).toISOString(),
    monitoringAt: null,
    announcedAt: null,
    respondedAt: status === "COMPLETED" ? createdAt.toISOString() : null,
    completedAt: status === "COMPLETED" ? createdAt.toISOString() : null,
    student,
    stop,
    trip: {
      id: "demo-trip-sece-02",
      busId: demoBus.id,
      busNumber: demoBus.number,
      routeId: demoRoute.id,
      routeName: demoRoute.name,
      status: "ON_ROUTE",
    },
  };
};

let pickupRequests: PickupRequestItem[] = [toRequest(DEMO_STUDENT.stopIndex, "COMPLETED", 48)];
let nextRequestNumber = 1;
let notifications: NotificationItem[] = [
  {
    id: "demo-notification-1",
    userId: student.id,
    title: "Bus approaching your stop",
    message: `${demoBus.number} is approaching ${stops[DEMO_STUDENT.stopIndex].name}.`,
    type: "BUS_APPROACHING",
    isRead: false,
    createdAt: new Date(Date.now() - 3 * 60_000).toISOString(),
  },
  {
    id: "demo-notification-2",
    userId: student.id,
    title: "Pickup request completed",
    message: `Your previous pickup request at ${stops[DEMO_STUDENT.stopIndex].name} was completed.`,
    type: "REQUEST_COMPLETED",
    isRead: false,
    createdAt: new Date(Date.now() - 48 * 60_000).toISOString(),
  },
  {
    id: "demo-notification-3",
    userId: student.id,
    title: "Trip started",
    message: `${demoBus.number} started its ${demoRoute.name} route.`,
    type: "TRIP_STARTED",
    isRead: true,
    createdAt: new Date(Date.now() - 90 * 60_000).toISOString(),
  },
];

export const demoStudentData = {
  listPickupRequests(): PickupRequestItem[] {
    return [...pickupRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  createPickupRequest(stopId: string): PickupRequestItem {
    const stopIndex = stops.findIndex((stop) => stop.id === stopId);
    if (stopIndex < 0) throw new Error("Choose a stop on your assigned route.");
    if (pickupRequests.some((request) => request.stopId === stopId && ["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED", "ACCEPTED"].includes(request.status))) {
      throw new Error("You already have an active request for this stop.");
    }

    const request = {
      ...toRequest(stopIndex, "PENDING", 0),
      id: `demo-request-new-${nextRequestNumber++}`,
    };
    pickupRequests = [request, ...pickupRequests];
    return request;
  },

  cancelPickupRequest(id: string): PickupRequestItem {
    const request = pickupRequests.find((item) => item.id === id);
    if (!request) throw new Error("Pickup request was not found.");
    if (!["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED", "ACCEPTED"].includes(request.status)) {
      throw new Error("This pickup request can no longer be cancelled.");
    }

    pickupRequests = pickupRequests.map((item) => item.id === id ? { ...item, status: "CANCELLED" } : item);
    return pickupRequests.find((item) => item.id === id)!;
  },

  updateDriverPickupRequest(id: string, status: "ACKNOWLEDGED" | "ACCEPTED" | "REJECTED" | "COMPLETED"): PickupRequestItem {
    const request = pickupRequests.find((item) => item.id === id);
    if (!request) throw new Error("Pickup request was not found.");
    const allowed: Record<typeof status, RequestStatusKey[]> = {
      ACKNOWLEDGED: ["PENDING", "MONITORING", "ANNOUNCED"],
      ACCEPTED: ["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED"],
      REJECTED: ["PENDING", "MONITORING", "ANNOUNCED", "ACKNOWLEDGED"],
      COMPLETED: ["ACKNOWLEDGED", "ACCEPTED"],
    };
    if (!allowed[status].includes(request.status)) {
      throw new Error(`A ${request.status.toLowerCase()} pickup request cannot be marked ${status.toLowerCase()}.`);
    }

    const now = new Date().toISOString();
    pickupRequests = pickupRequests.map((item) => item.id === id
      ? {
          ...item,
          status,
          respondedAt: status === "ACKNOWLEDGED" ? item.respondedAt : now,
          completedAt: status === "COMPLETED" ? now : item.completedAt,
        }
      : item);
    return pickupRequests.find((item) => item.id === id)!;
  },

  listNotifications(page: number, limit: number) {
    const start = Math.max(0, page - 1) * limit;
    const items = notifications.slice(start, start + limit);
    return {
      notifications: items,
      unreadCount: notifications.filter((item) => !item.isRead).length,
      total: notifications.length,
    };
  },

  unreadCount() {
    return notifications.filter((item) => !item.isRead).length;
  },

  markNotificationRead(id: string): NotificationItem {
    const notification = notifications.find((item) => item.id === id);
    if (!notification) throw new Error("Notification was not found.");
    notifications = notifications.map((item) => item.id === id ? { ...item, isRead: true } : item);
    return notifications.find((item) => item.id === id)!;
  },

  markAllNotificationsRead() {
    const updatedCount = notifications.filter((item) => !item.isRead).length;
    notifications = notifications.map((item) => ({ ...item, isRead: true }));
    return { updatedCount };
  },
};
