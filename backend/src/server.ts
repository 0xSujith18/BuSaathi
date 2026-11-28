import "dotenv/config";
import http from "node:http";
import { createApp } from "./app";
import { getEnv } from "./config/env";
import { logger } from "./config/logger";
import { prisma } from "./config/prisma";
import { startMaintenanceJobs } from "./jobs/maintenance.jobs";
import { createSocketServer } from "./sockets";

async function bootstrap(): Promise<void> {
  const env = getEnv();
  const app = createApp(env.CLIENT_ORIGINS);
  const server = http.createServer(app);
  const socketHandle = createSocketServer(server, env.CLIENT_ORIGINS);
  const jobs = startMaintenanceJobs();

  server.listen(env.PORT, () => {
    logger.info("BusSaathi backend listening", {
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
      demoMode: env.DEMO_MODE,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info("Shutting down server", { signal });
    jobs.stop();
    await socketHandle.close();
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((err) => {
  logger.error("Failed to start BusSaathi backend", {
    message: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
