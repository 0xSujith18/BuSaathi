import { z } from "zod";

const booleanFromEnv = z
  .enum(["true", "false"])
  .optional()
  .default("false")
  .transform((v) => v === "true");

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long"),
    JWT_EXPIRES_IN: z.string().min(1).default("12h"),
    PASSWORD_RESET_TOKEN_SECRET: z.string().min(32).optional(),
    PASSWORD_RESET_EXPIRES_MINUTES: positiveInt(30),
    CLIENT_ORIGIN: z.string().min(1).default("http://localhost:5173"),
    DEMO_MODE: booleanFromEnv,
    AI_MONITOR_DISTANCE_M: positiveInt(2000),
    AI_PREPARE_DISTANCE_M: positiveInt(1000),
    AI_TRIGGER_DISTANCE_M: positiveInt(500),
    LOCATION_STALE_SECONDS: positiveInt(30),
    LOCATION_MAX_ACCURACY_M: positiveInt(100),
    REQUEST_EXPIRY_MINUTES: positiveInt(90),
    LOCATION_RETENTION_DAYS: positiveInt(7),
    EMAIL_HOST: z.string().optional().default(""),
    EMAIL_PORT: z.coerce.number().int().positive().optional().default(587),
    EMAIL_USER: z.string().optional().default(""),
    EMAIL_PASSWORD: z.string().optional().default(""),
    EMAIL_FROM: z.string().optional().default("no-reply@bussaathi.local"),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production" && data.DEMO_MODE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DEMO_MODE"],
        message: "DEMO_MODE must never be true in production",
      });
    }
    if (!(
      data.AI_TRIGGER_DISTANCE_M < data.AI_PREPARE_DISTANCE_M &&
      data.AI_PREPARE_DISTANCE_M < data.AI_MONITOR_DISTANCE_M
    )) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AI_TRIGGER_DISTANCE_M"],
        message:
          "Required order: AI_TRIGGER_DISTANCE_M < AI_PREPARE_DISTANCE_M < AI_MONITOR_DISTANCE_M",
      });
    }
  });

export type Env = z.infer<typeof envSchema> & {
  CLIENT_ORIGINS: string[];
  EFFECTIVE_RESET_SECRET: string;
};

export function parseEnv(raw: NodeJS.ProcessEnv): Env {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `- ${i.path.join(".") || "env"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const data = parsed.data;
  return {
    ...data,
    CLIENT_ORIGINS: data.CLIENT_ORIGIN.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    EFFECTIVE_RESET_SECRET: data.PASSWORD_RESET_TOKEN_SECRET ?? data.JWT_SECRET,
  };
}

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}
