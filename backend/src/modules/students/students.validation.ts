import { z } from "zod";
import {
  ALLOWED_DEPARTMENTS,
  booleanQuery,
  paginationQuerySchema,
  passwordPolicy,
  phoneSchema,
} from "../../shared/utils/validation";

export const listStudentsQuerySchema = paginationQuerySchema.extend({
  department: z.string().trim().optional(),
  year: z.coerce.number().int().min(1).max(4).optional(),
  assigned: booleanQuery,
  isActive: booleanQuery,
});

export const createStudentSchema = z.object({
  name: z.string().trim().min(2, "Enter full name."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  registerNumber: z.string().trim().min(1, "Enter register number."),
  department: z.enum(ALLOWED_DEPARTMENTS),
  year: z.coerce.number().int().min(1).max(4),
  phone: phoneSchema,
  password: passwordPolicy,
  isActive: z.boolean().optional().default(true),
});

export const updateStudentSchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    email: z.string().trim().toLowerCase().email().optional(),
    registerNumber: z.string().trim().min(1).optional(),
    department: z.enum(ALLOWED_DEPARTMENTS).optional(),
    year: z.coerce.number().int().min(1).max(4).optional(),
    phone: phoneSchema.optional(),
    password: passwordPolicy.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const assignStudentSchema = z.union([
  z.object({
    busId: z.null(),
    routeId: z.null().optional(),
    stopId: z.null().optional(),
  }),
  z.object({
    busId: z.string().trim().min(1, "Bus ID is required."),
    routeId: z.string().trim().min(1, "Route ID is required."),
    stopId: z.string().trim().min(1, "Stop ID is required."),
  }),
]);
