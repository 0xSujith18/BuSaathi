import { z } from "zod";

export const listAnnouncementsQuerySchema = z.object({
  tripId: z.string().trim().min(1).optional(),
});

export const announcementIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const updateAnnouncementStatusSchema = z.object({
  status: z.enum(["DELIVERED", "FAILED"]),
});
