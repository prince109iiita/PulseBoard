import type { MonitorStatus } from "@prisma/client";
import { env } from "../config/env";
import { downMessage, recoveredMessage, sendWebhookAlert } from "../lib/alerts";
import { logger } from "../lib/logger";
import { prisma } from "../lib/prisma";
import { MONITOR_EVENTS_CHANNEL } from "../lib/queue";
import { redis } from "../lib/redis";
import type { MonitorEvent } from "../realtime/socket";
import { runHttpCheck } from "./checker";

// A site is only marked DOWN after FAILURE_THRESHOLD failures in a row.
// One slow or failed request is often a network blip, and alerting on it would cause false alarms.
export function nextStatus(current: MonitorStatus, isUp: boolean, consecutiveFailures: number): MonitorStatus {
  if (isUp) return "UP";
  return consecutiveFailures >= env.FAILURE_THRESHOLD ? "DOWN" : current;
}

export async function processMonitorCheck(monitorId: string) {
  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
    include: { user: { select: { alertWebhookUrl: true } } },
  });
  if (!monitor || monitor.isPaused) return null;

  const result = await runHttpCheck(monitor.url);
  const consecutiveFailures = result.isUp ? 0 : monitor.consecutiveFailures + 1;
  const previous = monitor.status;
  const status = nextStatus(previous, result.isUp, consecutiveFailures);
  const wentDown = status === "DOWN" && previous !== "DOWN";
  const recovered = status === "UP" && previous === "DOWN";

  // A transaction makes these writes all-or-nothing, so the data never ends up half-updated.
  const { check, resolvedIncident } = await prisma.$transaction(async (tx) => {
    const check = await tx.check.create({ data: { monitorId, ...result } });
    await tx.monitor.update({
      where: { id: monitorId },
      data: { status, consecutiveFailures, lastCheckedAt: check.checkedAt, lastResponseTimeMs: result.responseTimeMs },
    });

    if (wentDown) {
      await tx.incident.create({ data: { monitorId, cause: result.error ?? "Unknown error" } });
    }
    let resolvedIncident = null;
    if (recovered) {
      resolvedIncident = await tx.incident.findFirst({ where: { monitorId, resolvedAt: null }, orderBy: { startedAt: "desc" } });
      await tx.incident.updateMany({ where: { monitorId, resolvedAt: null }, data: { resolvedAt: check.checkedAt } });
    }
    return { check, resolvedIncident };
  });

  const webhook = monitor.user.alertWebhookUrl;
  if (webhook && (wentDown || recovered)) {
    const message = wentDown
      ? downMessage(monitor, result.error ?? "Unknown error")
      : recoveredMessage(monitor, resolvedIncident?.startedAt ?? null);
    sendWebhookAlert(webhook, message).catch((err) => logger.warn({ err, monitorId }, "Alert delivery failed"));
  }

  const event: MonitorEvent = {
    userId: monitor.userId,
    monitorId,
    status,
    previousStatus: previous,
    statusChanged: status !== previous,
    responseTimeMs: result.responseTimeMs,
    checkedAt: check.checkedAt.toISOString(),
  };
  await redis.publish(MONITOR_EVENTS_CHANNEL, JSON.stringify(event));

  return { status, statusChanged: event.statusChanged, check };
}
