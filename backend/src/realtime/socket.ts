import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { env } from "../config/env";
import { logger } from "../lib/logger";
import { MONITOR_EVENTS_CHANNEL } from "../lib/queue";
import { createRedis } from "../lib/redis";
import { AUTH_COOKIE, verifyToken } from "../middleware/auth";

export interface MonitorEvent {
  userId: string;
  monitorId: string;
  status: "PENDING" | "UP" | "DOWN";
  previousStatus: "PENDING" | "UP" | "DOWN";
  statusChanged: boolean;
  responseTimeMs: number;
  checkedAt: string;
}

function readCookie(header: string | undefined, name: string) {
  const match = header?.split(";").find((part) => part.trim().startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=").trim()) : undefined;
}

// The worker publishes check results to Redis. Every API instance subscribes and forwards
// each event to that user's browser tabs, so this keeps working with many API replicas.
export function attachRealtime(httpServer: HttpServer) {
  const io = new Server(httpServer, { cors: { origin: env.CORS_ORIGIN, credentials: true } });

  io.use((socket, next) => {
    const userId = verifyToken(readCookie(socket.handshake.headers.cookie, AUTH_COOKIE));
    if (!userId) return next(new Error("Not authenticated"));
    socket.data.userId = userId;
    next();
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });

  const subscriber = createRedis();
  subscriber.subscribe(MONITOR_EVENTS_CHANNEL).catch((err) => logger.error({ err }, "Redis subscribe failed"));
  subscriber.on("message", (_channel, raw) => {
    const event = JSON.parse(raw) as MonitorEvent;
    io.to(`user:${event.userId}`).emit("monitor:update", event);
  });

  return { io, close: () => Promise.all([io.close(), subscriber.quit()]) };
}
