import { z } from "zod";
import { BadRequestError } from "./errors";

export const ALLOWED_DEPARTMENTS = [
  "CSE",
  "IT",
  "AI & DS",
  "ECE",
  "EEE",
  "Mechanical",
  "Civil",
  "Other",
] as const;

export const passwordPolicy = z
  .string()
  .min(8, "Use at least 8 characters with a letter and a number.")
  .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
    message: "Use at least 8 characters with a letter and a number.",
  });

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.");

export const booleanQuery = z
  .enum(["true", "false"])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === "true"));

export const paginationQuerySchema = z.object({
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const idParamSchema = z.object({
  id: z.string().trim().min(1),
});

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse optional `from`/`to` date strings, expanding date-only `to` (`YYYY-MM-DD`) to end-of-day. */
export function parseDateRange(fromRaw?: unknown, toRaw?: unknown): { from?: Date; to?: Date } {
  let from: Date | undefined;
  let to: Date | undefined;

  if (typeof fromRaw === "string" && fromRaw.trim()) {
    const d = new Date(fromRaw.trim());
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestError("Invalid 'from' date filter.");
    }
    from = d;
  }

  if (typeof toRaw === "string" && toRaw.trim()) {
    const trimmed = toRaw.trim();
    const d = DATE_ONLY_RE.test(trimmed) ? new Date(`${trimmed}T23:59:59.999Z`) : new Date(trimmed);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestError("Invalid 'to' date filter.");
    }
    to = d;
  }

  return { from, to };
}
