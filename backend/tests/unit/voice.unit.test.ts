import { beforeAll, describe, expect, it } from "vitest";
import { resetEnvCacheForTests } from "../../src/config/env";
import {
  announcementsService,
  renderVoiceTemplate,
} from "../../src/modules/announcements/announcements.service";
import { busesService } from "../../src/modules/buses/buses.service";
import { routesService } from "../../src/modules/routes/routes.service";
import { tripsService } from "../../src/modules/trips/trips.service";
import { appEvents } from "../../src/shared/utils/events";
import { hashPassword } from "../../src/shared/utils/password";
import { mockPrisma, mockStore } from "../fixtures/mockPrisma";

describe("AI Voice Announcement Engine", () => {
  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-characters";
    resetEnvCacheForTests();
  });

  it("renders English and Tamil templates accurately", () => {
    const en = renderVoiceTemplate("ENGLISH", { stopName: "Eshwar Nagar" });
    const ta = renderVoiceTemplate("TAMIL", { stopName: "Eshwar Nagar" });

    expect(en).toBe("A student is waiting at Eshwar Nagar. Your bus is approaching.");
    expect(ta).toBe(
      "Eshwar Nagar நிறுத்தத்தில் ஒரு மாணவர் காத்திருக்கிறார். உங்கள் பேருந்து அருகில் வருகிறது.",
    );
  });

  it("persists announcement once and deduplicates repeated trigger calls", async () => {
    const pass = await hashPassword("Pass1234");
    const driver = mockStore.seedUser({
      name: "Murugan K",
      email: "m@sece.ac.in",
      role: "DRIVER",
      phone: "9876543210",
      preferredLanguage: "TAMIL",
      passwordHash: pass,
    });
    const student = mockStore.seedUser({
      name: "Kavya",
      email: "k@sece.ac.in",
      role: "STUDENT",
      registerNumber: "22CS012",
      department: "CSE",
      year: 2,
      phone: "9876543211",
      passwordHash: pass,
    });
    const route = await routesService.createRoute({
      name: "Pollachi Route",
      isActive: true,
      stops: [{ name: "Mahalingapuram", latitude: 10.676, longitude: 77.011 }],
    });
    await busesService.createBus({
      number: "SECE-01",
      plate: "TN 38 AB 1201",
      capacity: 45,
      assignedDriverId: driver.id,
      assignedRouteId: route.id,
      isActive: true,
    });
    const trip = await tripsService.startTrip(driver.id, "PICKUP");
    const pickupReq = await mockPrisma.pickupRequest.create({
      data: {
        studentId: student.id,
        tripId: trip.id,
        stopId: route.stops[0].id,
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });

    const emitted: unknown[] = [];
    const onAnnouncement = (p: { announcement: unknown }) => emitted.push(p.announcement);
    appEvents.on("announcement:created", onAnnouncement);

    try {
      const first = await announcementsService.generateForPickupTrigger(
        {
          id: pickupReq.id,
          stop: { name: route.stops[0].name },
          student: { name: student.name },
        },
        trip,
        420,
      );
      const second = await announcementsService.generateForPickupTrigger(
        {
          id: pickupReq.id,
          stop: { name: route.stops[0].name },
          student: { name: student.name },
        },
        trip,
        390,
      );

      expect(first).not.toBeNull();
      expect(first?.language).toBe("TAMIL");
      expect(first?.announcementText).toContain("Mahalingapuram");
      expect(first?.alternateLanguage).toBe("ENGLISH");
      expect(second).toBeNull();
      expect(emitted).toHaveLength(1);
      expect(mockStore.voiceAnnouncements).toHaveLength(1);
    } finally {
      appEvents.off("announcement:created", onAnnouncement);
    }
  });
});
