import "dotenv/config";
import { z } from "zod";

const booleanString = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  COOKIE_SECURE: booleanString,
  ALLOW_PRIVATE_TARGETS: booleanString,
  WORKER_CONCURRENCY: z.coerce.number().default(10),
  WORKER_METRICS_PORT: z.coerce.number().default(9101),
  CHECK_TIMEOUT_MS: z.coerce.number().default(10_000),
  FAILURE_THRESHOLD: z.coerce.number().min(1).default(2),
  CHECK_RETENTION_DAYS: z.coerce.number().min(1).default(7),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
