import http from "node:http";
import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { prisma } from "./lib/prisma";
import { checkQueue } from "./lib/queue";
import { redis } from "./lib/redis";
import { attachRealtime } from "./realtime/socket";

const httpServer = http.createServer(createApp());
const realtime = attachRealtime(httpServer);

httpServer.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT} (docs at /api/docs)`);
});

// Graceful shutdown: finish in-flight requests and close connections when Docker stops the container.
async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  httpServer.close();
  await realtime.close();
  await checkQueue.close();
  await Promise.all([prisma.$disconnect(), redis.quit()]);
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
