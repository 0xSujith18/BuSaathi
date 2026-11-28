import { z } from "zod";
import { booleanQuery, paginationQuerySchema } from "../../shared/utils/validation";

export const listBusesQuerySchema = paginationQuerySchema.extend({
  active: booleanQuery,
});

export const createBusSchema = z.object({
  number: z.string().trim().min(1, "Bus number is required."),
  plate: z.string().trim().min(3, "Vehicle plate is required."),
  capacity: z.coerce.number().int().min(10).max(120).default(50),
  assignedDriverId: z.string().trim().min(1).nullable().optional(),
  assignedRouteId: z.string().trim().min(1).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateBusSchema = z
  .object({
    number: z.string().trim().min(1).optional(),
    plate: z.string().trim().min(3).optional(),
    capacity: z.coerce.number().int().min(10).max(120).optional(),
    assignedDriverId: z.string().trim().min(1).nullable().optional(),
    assignedRouteId: z.string().trim().min(1).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });
