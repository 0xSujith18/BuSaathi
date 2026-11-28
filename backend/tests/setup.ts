import { beforeEach, vi } from "vitest";
import { notificationsService } from "../src/modules/notifications/notifications.service";
import { mockStore } from "./fixtures/mockPrisma";

vi.mock("../src/config/prisma", async () => {
  if (process.env.USE_REAL_DB === "true") {
    return vi.importActual("../src/config/prisma");
  }
  const { mockPrisma } = await import("./fixtures/mockPrisma");
  return { prisma: mockPrisma };
});

beforeEach(() => {
  mockStore.reset();
  notificationsService.resetProximityAlertCacheForTests();
});
