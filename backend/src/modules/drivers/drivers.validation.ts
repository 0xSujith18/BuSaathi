import { z } from "zod";
import {
  booleanQuery,
  paginationQuerySchema,
  passwordPolicy,
  phoneSchema,
} from "../../shared/utils/validation";

export const listDriversQuerySchema = paginationQuerySchema.extend({
  available: booleanQuery,
  isActive: booleanQuery,
});

export const createDriverSchema = z.object({
  name: z.string().trim().min(2, "Enter driver name."),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  phone: phoneSchema,
  password: passwordPolicy,
  employeeId: z.string().trim().min(1).optional(),
  preferredLanguage: z.enum(["ENGLISH", "TAMIL"]).optional().default("ENGLISH"),
  isAvailable: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

export const updateDriverSchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    email: z.string().trim().toLowerCase().email().optional(),
    phone: phoneSchema.optional(),
    password: passwordPolicy.optional(),
    employeeId: z.string().trim().min(1).nullable().optional(),
    preferredLanguage: z.enum(["ENGLISH", "TAMIL"]).optional(),
    isAvailable: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const updateDriverPreferencesSchema = z.object({
  preferredLanguage: z.enum(["ENGLISH", "TAMIL"]),
});
