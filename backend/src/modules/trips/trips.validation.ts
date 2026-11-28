import { z } from "zod";
import { paginationQuerySchema } from "../../shared/utils/validation";

export const startTripSchema = z.object({
  direction: z.enum(["PICKUP", "DROP"]).optional().default("PICKUP"),
});

export const updateTripStopStateSchema = z
  .object({
    boardedCount: z.coerce.number().int().min(0).optional(),
    status: z.enum(["ON_ROUTE", "APPROACHING_STOP", "DELAYED"]).optional(),
    currentStopIndex: z.coerce.number().int().min(0).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const tripIdParamSchema = z.object({
  tripId: z.string().trim().min(1),
});

export const adminTripsQuerySchema = paginationQuerySchema.extend({
  status: z
    .enum([
      "NOT_STARTED",
      "ON_ROUTE",
      "APPROACHING_STOP",
      "DELAYED",
      "LOCATION_UNAVAILABLE",
      "COMPLETED",
    ])
    .optional(),
  busId: z.string().trim().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});
