import { getEnv } from "../config/env";
import { logger } from "../config/logger";
import { prisma } from "../config/prisma";
import { pickupRequestsService } from "../modules/pickup-requests/pickup-requests.service";
import { mapTripWithRelations, tripInclude } from "../modules/trips/trips.service";
import { appEvents } from "../shared/utils/events";

export async function runStaleLocationCheck(now = new Date()): Promise<number> {
  const staleBefore = new Date(now.getTime() - getEnv().LOCATION_STALE_SECONDS * 1000);
  const candidates = await prisma.trip.findMany({
    where: {
      status: { in: ["ON_ROUTE", "APPROACHING_STOP", "DELAYED"] },
      OR: [
        { lastLocationAt: { lt: staleBefore } },
        { AND: [{ lastLocationAt: null }, { startedAt: { lt: staleBefore } }] },
      ],
    },
    include: tripInclude,
  });

  for (const c of candidates) {
    const row = await prisma.trip.update({
      where: { id: c.id },
      data: {
        previousActiveStatus: c.status,
        status: "LOCATION_UNAVAILABLE",
      },
      include: tripInclude,
    });
    appEvents.emit("trip:status", mapTripWithRelations(row));
  }

  return candidates.length;
}

export async function runPickupRequestExpiry(now = new Date()): Promise<number> {
  const expired = await pickupRequestsService.expireOverdueRequests(now);
  return expired.length;
}

export async function runLocationTelemetryRetentionCleanup(now = new Date()): Promise<number> {
  const retentionMs = getEnv().LOCATION_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const olderThan = new Date(now.getTime() - retentionMs);
  const res = await prisma.locationPing.deleteMany({
    where: { recordedAt: { lt: olderThan } },
  });
  return res.count;
}

export interface JobSchedulerHandle {
  stop(): void;
}

export function startMaintenanceJobs(): JobSchedulerHandle {
  let fastRunning = false;
  let cleanupRunning = false;

  const fastInterval = setInterval(() => {
    if (fastRunning) return;
    fastRunning = true;
    void (async () => {
      try {
        await runStaleLocationCheck();
        await runPickupRequestExpiry();
      } catch (err) {
        logger.error("Maintenance fast job failed", {
          error: err instanceof Error ? err.message : String(err),
        });
      } finally {
        fastRunning = false;
      }
    })();
  }, 15_000);
  fastInterval.unref();

  const cleanupInterval = setInterval(
    () => {
      if (cleanupRunning) return;
      cleanupRunning = true;
      void (async () => {
        try {
          const deleted = await runLocationTelemetryRetentionCleanup();
          if (deleted > 0) {
            logger.info("Pruned expired location telemetry", { deleted });
          }
        } catch (err) {
          logger.error("Telemetry cleanup job failed", {
            error: err instanceof Error ? err.message : String(err),
          });
        } finally {
          cleanupRunning = false;
        }
      })();
    },
    60 * 60 * 1000,
  );
  cleanupInterval.unref();

  return {
    stop() {
      clearInterval(fastInterval);
      clearInterval(cleanupInterval);
    },
  };
}
