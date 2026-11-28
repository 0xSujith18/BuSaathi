import { z } from "zod";

export const locationUpdateSchema = z.object({
  latitude: z.coerce.number().min(-90, "Invalid latitude.").max(90, "Invalid latitude."),
  longitude: z.coerce.number().min(-180, "Invalid longitude.").max(180, "Invalid longitude."),
  accuracy: z.coerce.number().nonnegative("Accuracy must be non-negative."),
  timestamp: z.string().datetime({ offset: true }).or(z.string().min(1)).optional(),
});

export const busIdParamSchema = z.object({
  busId: z.string().trim().min(1),
});

export const adminTrackingQuerySchema = z.object({
  search: z.string().trim().optional(),
  filter: z.enum(["all", "active", "inactive"]).optional().default("all"),
});
