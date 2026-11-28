import type http from "node:http";
import { Server as SocketIOServer, type Socket } from "socket.io";
import { z } from "zod";
import { getEnv } from "../config/env";
import { logger } from "../config/logger";
import { prisma } from "../config/prisma";
import { trackingService } from "../modules/tracking/tracking.service";
import { locationUpdateSchema } from "../modules/tracking/tracking.validation";
import { tripsService, type TripWithRelations } from "../modules/trips/trips.service";
import { toPublicUser, type PublicUser } from "../modules/users/users.service";
import { appEvents, type AppEventMap } from "../shared/utils/events";
import { verifyAccessToken } from "../shared/utils/jwt";

const socketLocationPayloadSchema = locationUpdateSchema.extend({
  tripId: z.string().trim().min(1),
});

const socketTripIdPayloadSchema = z.object({
  tripId: z.string().trim().min(1),
});

export interface SocketServerHandle {
  io: SocketIOServer;
  close(): Promise<void>;
}

interface AuthedSocketData {
  user: PublicUser;
}

export function createSocketServer(
  httpServer: http.Server,
  allowedOrigins?: string[],
): SocketServerHandle {
  const origins = allowedOrigins ?? getEnv().CLIENT_ORIGINS;

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || origins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Socket origin not allowed: ${origin}`));
      },
      credentials: true,
    },
  });

  // Authenticate every socket handshake via JWT + active DB user check
  io.use(async (socket, next) => {
    try {
      const authToken =
        typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : undefined;
      const header = socket.handshake.headers.authorization;
      const bearerToken =
        typeof header === "string" && header.startsWith("Bearer ")
          ? header.slice("Bearer ".length).trim()
          : undefined;

      const rawToken = authToken || bearerToken;
      if (!rawToken) {
        next(new Error("Authentication required."));
        return;
      }

      const payload = verifyAccessToken(rawToken);
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || !user.isActive) {
        next(new Error("Authentication failed."));
        return;
      }

      (socket.data as AuthedSocketData).user = toPublicUser(user);
      next();
    } catch {
      next(new Error("Session expired. Please sign in again."));
    }
  });

  async function assignAuthorizedRooms(socket: Socket, user: PublicUser): Promise<void> {
    await socket.join(`user:${user.id}`);

    if (user.role === "ADMIN") {
      await socket.join("admin:fleet");
      return;
    }

    let busId: string | undefined;
    if (user.role === "STUDENT") {
      const assignment = await prisma.studentAssignment.findUnique({
        where: { studentId: user.id },
        select: { busId: true },
      });
      busId = assignment?.busId;
    } else if (user.role === "DRIVER") {
      const bus = await prisma.bus.findUnique({
        where: { assignedDriverId: user.id },
        select: { id: true },
      });
      busId = bus?.id;
    }

    if (busId) {
      await socket.join(`bus:${busId}`);
      const activeTrip = await prisma.trip.findFirst({
        where: { busId, status: { not: "COMPLETED" } },
        select: { id: true },
        orderBy: { startedAt: "desc" },
      });
      if (activeTrip) {
        await socket.join(`trip:${activeTrip.id}`);
      }
    }
  }

  function broadcastTripLocation(trip: TripWithRelations) {
    if (trip.status === "COMPLETED") return;
    if (trip.latestLatitude === null || trip.latestLongitude === null) return;

    const locationPayload = {
      tripId: trip.id,
      busId: trip.busId,
      pos: { lat: trip.latestLatitude, lng: trip.latestLongitude },
      accuracyM: trip.latestAccuracyM,
      recordedAt: trip.lastLocationAt,
      status: trip.status,
    };
    const etaPayload = {
      tripId: trip.id,
      busId: trip.busId,
      prevIdx: trip.currentStopIndex,
      nextIdx: trip.nextStopIndex ?? trip.currentStopIndex,
      distToNextM: trip.distToNextM,
      etaMin: trip.etaMin,
    };

    io.to(`bus:${trip.busId}`)
      .to(`trip:${trip.id}`)
      .to("admin:fleet")
      .emit("trip:location:updated", locationPayload);

    io.to(`bus:${trip.busId}`)
      .to(`trip:${trip.id}`)
      .to("admin:fleet")
      .emit("trip:eta:updated", etaPayload);
  }

  function broadcastTripStatus(trip: TripWithRelations) {
    io.to(`bus:${trip.busId}`).to(`trip:${trip.id}`).to("admin:fleet").emit("trip:status:updated", {
      tripId: trip.id,
      busId: trip.busId,
      status: trip.status,
      boardedCount: trip.boardedCount,
      startedAt: trip.startedAt,
      endedAt: trip.endedAt,
    });
  }

  const onTripStarted = (raw: unknown) => {
    const trip = raw as TripWithRelations;
    io.in(`bus:${trip.busId}`).socketsJoin(`trip:${trip.id}`);
    broadcastTripStatus(trip);
  };
  const onTripLocation = (raw: unknown) => {
    broadcastTripLocation(raw as TripWithRelations);
  };
  const onTripStatus = (raw: unknown) => {
    broadcastTripStatus(raw as TripWithRelations);
  };
  const onTripCompleted = (raw: unknown) => {
    const trip = raw as TripWithRelations;
    io.in(`trip:${trip.id}`).socketsLeave(`trip:${trip.id}`);
  };
  const onPickupCreated = (payload: AppEventMap["pickup:created"]) => {
    io.to(`bus:${payload.busId}`)
      .to(`user:${payload.studentId}`)
      .to("admin:fleet")
      .emit("pickup:request:created", { request: payload.request });
  };
  const onPickupUpdated = (payload: AppEventMap["pickup:updated"]) => {
    io.to(`bus:${payload.busId}`)
      .to(`user:${payload.studentId}`)
      .to("admin:fleet")
      .emit("pickup:request:updated", { request: payload.request });
  };
  const onAnnouncementCreated = (payload: AppEventMap["announcement:created"]) => {
    io.to(`bus:${payload.busId}`)
      .to(`user:${payload.driverId}`)
      .emit("pickup:request:announced", { announcement: payload.announcement });
  };
  const onNotificationCreated = (payload: AppEventMap["notification:created"]) => {
    io.to(`user:${payload.userId}`).emit("notification:created", {
      notification: payload.notification,
      unreadCount: payload.unreadCount,
    });
  };

  appEvents.on("trip:started", onTripStarted);
  appEvents.on("trip:location", onTripLocation);
  appEvents.on("trip:status", onTripStatus);
  appEvents.on("trip:completed", onTripCompleted);
  appEvents.on("pickup:created", onPickupCreated);
  appEvents.on("pickup:updated", onPickupUpdated);
  appEvents.on("announcement:created", onAnnouncementCreated);
  appEvents.on("notification:created", onNotificationCreated);

  io.on("connection", async (socket) => {
    const user = (socket.data as AuthedSocketData).user;
    try {
      await assignAuthorizedRooms(socket, user);
    } catch (err) {
      logger.error("Socket room assignment failed", {
        userId: user.id,
        error: err instanceof Error ? err.message : String(err),
      });
      socket.disconnect(true);
      return;
    }

    socket.on(
      "driver:location:update",
      async (
        rawPayload: unknown,
        ack?: (res: { ok: boolean; error?: string; trip?: unknown }) => void,
      ) => {
        if (user.role !== "DRIVER") {
          ack?.({ ok: false, error: "Only drivers can publish location updates." });
          return;
        }
        const parsed = socketLocationPayloadSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({
            ok: false,
            error: parsed.error.issues[0]?.message ?? "Invalid location payload.",
          });
          return;
        }

        try {
          const result = await trackingService.submitLocationUpdate(user.id, parsed.data.tripId, {
            latitude: parsed.data.latitude,
            longitude: parsed.data.longitude,
            accuracy: parsed.data.accuracy,
            timestamp: parsed.data.timestamp,
          });
          ack?.({ ok: true, trip: result.trip });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : "Failed to record location.",
          });
        }
      },
    );

    socket.on(
      "driver:trip:started",
      async (rawPayload: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => {
        if (user.role !== "DRIVER") {
          ack?.({ ok: false, error: "Only drivers can broadcast trip start." });
          return;
        }
        const parsed = socketTripIdPayloadSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({ ok: false, error: "Invalid tripId." });
          return;
        }
        const trip = await tripsService.findTripById(parsed.data.tripId);
        if (!trip || trip.driverId !== user.id || trip.status === "COMPLETED") {
          ack?.({ ok: false, error: "Active trip not found for this driver." });
          return;
        }
        io.in(`bus:${trip.busId}`).socketsJoin(`trip:${trip.id}`);
        broadcastTripStatus(trip);
        ack?.({ ok: true });
      },
    );

    socket.on(
      "driver:trip:completed",
      async (rawPayload: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => {
        if (user.role !== "DRIVER") {
          ack?.({ ok: false, error: "Only drivers can complete trips." });
          return;
        }
        const parsed = socketTripIdPayloadSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({ ok: false, error: "Invalid tripId." });
          return;
        }
        try {
          const trip = await tripsService.findTripById(parsed.data.tripId);
          if (!trip || trip.driverId !== user.id) {
            ack?.({ ok: false, error: "Trip not found for this driver." });
            return;
          }
          if (trip.status !== "COMPLETED") {
            await tripsService.completeTrip(user.id, trip.id);
          } else {
            broadcastTripStatus(trip);
            io.in(`trip:${trip.id}`).socketsLeave(`trip:${trip.id}`);
          }
          ack?.({ ok: true });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : "Failed to complete trip.",
          });
        }
      },
    );
  });

  return {
    io,
    close() {
      appEvents.off("trip:started", onTripStarted);
      appEvents.off("trip:location", onTripLocation);
      appEvents.off("trip:status", onTripStatus);
      appEvents.off("trip:completed", onTripCompleted);
      appEvents.off("pickup:created", onPickupCreated);
      appEvents.off("pickup:updated", onPickupUpdated);
      appEvents.off("announcement:created", onAnnouncementCreated);
      appEvents.off("notification:created", onNotificationCreated);

      return new Promise((resolve) => {
        io.close(() => resolve());
      });
    },
  };
}
