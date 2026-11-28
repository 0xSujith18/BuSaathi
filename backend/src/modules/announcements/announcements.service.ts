import type { Prisma, VoiceAnnouncementStatus, VoiceLanguage } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { ForbiddenError, NotFoundError } from "../../shared/utils/errors";
import { appEvents } from "../../shared/utils/events";

export interface VoiceAnnouncementDto {
  id: string;
  tripId: string;
  pickupRequestId: string;
  language: VoiceLanguage;
  announcementText: string;
  triggerDistanceM: number;
  status: VoiceAnnouncementStatus;
  createdAt: Date;
  stopName?: string;
  studentName?: string;
}

export interface GeneratedAnnouncementPayload extends VoiceAnnouncementDto {
  busId: string;
  driverId: string;
  alternateLanguage: VoiceLanguage;
  alternateText: string;
}

const VOICE_TEMPLATES: Record<VoiceLanguage, string> = {
  ENGLISH: "A student is waiting at [STOP_NAME]. Your bus is approaching.",
  TAMIL: "[STOP_NAME] நிறுத்தத்தில் ஒரு மாணவர் காத்திருக்கிறார். உங்கள் பேருந்து அருகில் வருகிறது.",
};

export function renderVoiceTemplate(
  language: VoiceLanguage,
  ctx: { stopName: string; studentName?: string; busNumber?: string },
): string {
  const template = VOICE_TEMPLATES[language] ?? VOICE_TEMPLATES.ENGLISH;
  return template
    .replace(/\[STOP_NAME\]/g, ctx.stopName)
    .replace(/\[STUDENT_NAME\]/g, ctx.studentName ?? "a student")
    .replace(/\[BUS_NUMBER\]/g, ctx.busNumber ?? "your bus");
}

const announcementInclude = {
  pickupRequest: {
    include: {
      stop: { select: { name: true } },
      student: { select: { name: true } },
    },
  },
} satisfies Prisma.VoiceAnnouncementInclude;

type AnnouncementPayload = Prisma.VoiceAnnouncementGetPayload<{
  include: typeof announcementInclude;
}>;

function mapAnnouncement(row: AnnouncementPayload): VoiceAnnouncementDto {
  return {
    id: row.id,
    tripId: row.tripId,
    pickupRequestId: row.pickupRequestId,
    language: row.language,
    announcementText: row.announcementText,
    triggerDistanceM: row.triggerDistanceM,
    status: row.status,
    createdAt: row.createdAt,
    stopName: row.pickupRequest.stop.name,
    studentName: row.pickupRequest.student.name,
  };
}

export const announcementsService = {
  async generateForPickupTrigger(
    request: { id: string; stop?: { name: string }; student?: { name: string } },
    trip: {
      id: string;
      busId: string;
      driverId: string;
      bus: { number: string };
      driver: { preferredLanguage: VoiceLanguage };
    },
    distanceM: number,
  ): Promise<GeneratedAnnouncementPayload | null> {
    const primaryLanguage: VoiceLanguage = trip.driver.preferredLanguage ?? "ENGLISH";
    const existing = await prisma.voiceAnnouncement.findUnique({
      where: {
        pickupRequestId_language: {
          pickupRequestId: request.id,
          language: primaryLanguage,
        },
      },
      include: announcementInclude,
    });
    if (existing) {
      return null; // Deduplicated: already generated for this pickup request
    }

    const stopName = request.stop?.name ?? "next stop";
    const studentName = request.student?.name;
    const busNumber = trip.bus.number;

    const announcementText = renderVoiceTemplate(primaryLanguage, {
      stopName,
      studentName,
      busNumber,
    });
    const alternateLanguage: VoiceLanguage = primaryLanguage === "ENGLISH" ? "TAMIL" : "ENGLISH";
    const alternateText = renderVoiceTemplate(alternateLanguage, {
      stopName,
      studentName,
      busNumber,
    });

    const created = await prisma.voiceAnnouncement.create({
      data: {
        tripId: trip.id,
        pickupRequestId: request.id,
        language: primaryLanguage,
        announcementText,
        triggerDistanceM: distanceM,
        status: "QUEUED",
      },
      include: announcementInclude,
    });

    const payload: GeneratedAnnouncementPayload = {
      ...mapAnnouncement(created),
      busId: trip.busId,
      driverId: trip.driverId,
      alternateLanguage,
      alternateText,
    };

    appEvents.emit("announcement:created", {
      busId: payload.busId,
      driverId: payload.driverId,
      announcement: payload,
    });

    return payload;
  },

  async listDriverAnnouncements(
    driverId: string,
    tripId?: string,
  ): Promise<VoiceAnnouncementDto[]> {
    let targetTripId = tripId;
    if (targetTripId) {
      const trip = await prisma.trip.findUnique({ where: { id: targetTripId } });
      if (!trip) throw new NotFoundError("Trip not found.");
      if (trip.driverId !== driverId) {
        throw new ForbiddenError("You can only view voice announcements for your own trip.");
      }
    } else {
      const active = await prisma.trip.findFirst({
        where: { driverId, status: { not: "COMPLETED" } },
        orderBy: { startedAt: "desc" },
      });
      if (!active) return [];
      targetTripId = active.id;
    }

    const rows = await prisma.voiceAnnouncement.findMany({
      where: { tripId: targetTripId },
      include: announcementInclude,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapAnnouncement);
  },

  async markAnnouncementStatus(
    driverId: string,
    announcementId: string,
    status: Extract<VoiceAnnouncementStatus, "DELIVERED" | "FAILED">,
  ): Promise<VoiceAnnouncementDto> {
    const existing = await prisma.voiceAnnouncement.findUnique({
      where: { id: announcementId },
      include: announcementInclude,
    });
    if (!existing) throw new NotFoundError("Voice announcement not found.");

    const trip = await prisma.trip.findUnique({ where: { id: existing.tripId } });
    if (!trip || trip.driverId !== driverId) {
      throw new ForbiddenError("You can only update announcements for your own trip.");
    }

    const updated = await prisma.voiceAnnouncement.update({
      where: { id: announcementId },
      data: { status },
      include: announcementInclude,
    });
    return mapAnnouncement(updated);
  },
};
