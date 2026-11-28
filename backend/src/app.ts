import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { getEnv } from "./config/env";
import { prisma } from "./config/prisma";
import { driverAnnouncementsRouter } from "./modules/announcements/announcements.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { adminBusesRouter } from "./modules/buses/buses.routes";
import { adminDriversRouter, driverSelfRouter } from "./modules/drivers/drivers.routes";
import { studentNotificationsRouter } from "./modules/notifications/notifications.routes";
import {
  driverPickupRouter,
  studentPickupRouter,
} from "./modules/pickup-requests/pickup-requests.routes";
import { adminReportsRouter } from "./modules/reports/reports.routes";
import { adminRoutesRouter, publicRoutesRouter } from "./modules/routes/routes.routes";
import { adminStudentsRouter } from "./modules/students/students.routes";
import {
  adminTrackingRouter,
  driverTrackingRouter,
  studentTrackingRouter,
} from "./modules/tracking/tracking.routes";
import { adminTripsRouter, driverTripsRouter } from "./modules/trips/trips.routes";
import { errorHandler, notFoundHandler } from "./shared/middleware/error.middleware";
import { asyncHandler } from "./shared/utils/asyncHandler";

async function checkDatabase(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export function createApp(allowedOrigins?: string[]): Express {
  const app = express();
  const origins = allowedOrigins ?? getEnv().CLIENT_ORIGINS;

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || origins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin not allowed by CORS: ${origin}`));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));

  app.get(
    "/api/health",
    asyncHandler(async (_req, res) => {
      const dbOk = await checkDatabase();
      res.status(dbOk ? 200 : 503).json({
        status: dbOk ? "ok" : "degraded",
        service: "bussaathi-backend",
        database: dbOk ? "connected" : "disconnected",
        timestamp: new Date().toISOString(),
      });
    }),
  );

  app.use("/api/auth", authRouter);
  app.use("/api/routes", publicRoutesRouter);

  app.use("/api/admin/students", adminStudentsRouter);
  app.use("/api/admin/drivers", adminDriversRouter);
  app.use("/api/admin/buses", adminBusesRouter);
  app.use("/api/admin/trips", adminTripsRouter);
  app.use("/api/admin/tracking", adminTrackingRouter);
  app.use("/api/admin", adminRoutesRouter);
  app.use("/api/admin", adminReportsRouter);

  app.use("/api/driver/trips", driverTripsRouter);
  app.use("/api/driver/trips", driverTrackingRouter);
  app.use("/api/driver/pickup-requests", driverPickupRouter);
  app.use("/api/driver/voice-announcements", driverAnnouncementsRouter);
  app.use("/api/driver", driverSelfRouter);

  app.use("/api/student/pickup-requests", studentPickupRouter);
  app.use("/api/student/notifications", studentNotificationsRouter);
  app.use("/api/student", studentTrackingRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
