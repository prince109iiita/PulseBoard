import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { openApiSpec } from "./docs/openapi";
import { logger } from "./lib/logger";
import { metricsMiddleware, registry } from "./lib/metrics";
import { prisma } from "./lib/prisma";
import { redis } from "./lib/redis";
import { errorHandler } from "./middleware/errorHandler";
import { authRouter } from "./modules/auth/auth.routes";
import { monitorRouter } from "./modules/monitors/monitor.routes";
import { settingsRouter } from "./modules/settings/settings.routes";
import { statusRouter } from "./modules/status/status.routes";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1); // we run behind Nginx; needed for correct client IPs in rate limiting
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === "/metrics" || req.url === "/api/health" },
    }),
  );
  app.use(metricsMiddleware);

  // Scraped by Prometheus. Nginx does not expose this path publicly.
  app.get("/metrics", async (_req, res) => {
    res.set("Content-Type", registry.contentType);
    res.send(await registry.metrics());
  });

  app.get("/api/health", async (_req, res) => {
    const [database, cache] = await Promise.allSettled([prisma.$queryRaw`SELECT 1`, redis.ping()]);
    const healthy = database.status === "fulfilled" && cache.status === "fulfilled";
    res.status(healthy ? 200 : 503).json({
      status: healthy ? "ok" : "degraded",
      database: database.status === "fulfilled" ? "up" : "down",
      redis: cache.status === "fulfilled" ? "up" : "down",
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.use("/api/auth", authRouter);
  app.use("/api/monitors", monitorRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/status", statusRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });
  app.use(errorHandler);

  return app;
}
