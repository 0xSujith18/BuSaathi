import { z } from "zod";

export const createPickupRequestSchema = z.object({
  stopId: z.string().trim().min(1, "Select an approved boarding stop."),
  tripId: z.string().trim().min(1).optional(),
});

export const pickupRequestIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const driverPickupQuerySchema = z.object({
  tripId: z.string().trim().min(1).optional(),
});
