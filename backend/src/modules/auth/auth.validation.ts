import { z } from "zod";
import { ALLOWED_DEPARTMENTS, passwordPolicy, phoneSchema } from "../../shared/utils/validation";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name."),
  email: z.string().trim().toLowerCase().email("Enter a valid college email."),
  registerNumber: z.string().trim().min(1, "Enter your register number."),
  department: z.enum(ALLOWED_DEPARTMENTS, {
    errorMap: () => ({ message: "Choose your department." }),
  }),
  year: z.coerce
    .number()
    .int("Choose your academic year.")
    .min(1, "Choose your academic year.")
    .max(4, "Choose your academic year."),
  phone: phoneSchema,
  password: passwordPolicy,
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or user ID."),
  password: z.string().min(1, "Enter your password."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter the email you registered with."),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, "Reset token is required."),
  password: passwordPolicy,
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
