import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().default("http://localhost:3000"),
  BETTER_AUTH_URL: z.string().default("http://localhost:3000"),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  DATABASE_URL: z.string().min(1).optional(),
  REDIS_URL: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().default("Nexora <noreply@nexora.local>"),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((value) => value === "true"),
  S3_ENDPOINT: z.string().default("http://localhost:9000"),
  S3_PUBLIC_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("nexora"),
  S3_ACCESS_KEY: z.string().default("nexora"),
  S3_SECRET_KEY: z.string().default("nexora_minio_secret"),
  S3_FORCE_PATH_STYLE: z
    .string()
    .optional()
    .transform((value) => value !== "false"),
  BILLING_PROVIDER: z.enum(["demo", "stripe"]).default("demo"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_PRO: z.string().optional(),
  STRIPE_PRICE_BUSINESS: z.string().optional(),
  STRIPE_PRICE_ENTERPRISE: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  SEED_ALLOW: z
    .string()
    .optional()
    .transform((value) => value === "true"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function getEnv() {
  if (!cached) {
    cached = envSchema.parse(process.env);
  }
  return cached;
}

export function requireEnv(name: "DATABASE_URL" | "BETTER_AUTH_SECRET" | "REDIS_URL") {
  const env = getEnv();
  const value = env[name];
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

export function billingMode() {
  const env = getEnv();
  if (env.STRIPE_SECRET_KEY && env.BILLING_PROVIDER !== "demo") {
    return "stripe" as const;
  }
  if (env.NODE_ENV === "production") {
    return "unconfigured" as const;
  }
  return "demo" as const;
}
