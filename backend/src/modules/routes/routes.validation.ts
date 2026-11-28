import { z } from "zod";

export const stopInputSchema = z.object({
  name: z.string().trim().min(1, "Stop name is required."),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  sequence: z.coerce.number().int().min(1).optional(),
});

export const updateStopSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    sequence: z.coerce.number().int().min(1).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const createRouteSchema = z.object({
  name: z.string().trim().min(2, "Route name is required."),
  description: z.string().trim().optional(),
  isActive: z.boolean().optional().default(true),
  stops: z.array(stopInputSchema).optional(),
});

export const updateRouteSchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    description: z.string().trim().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const routeIdParamSchema = z.object({ routeId: z.string().trim().min(1) });
