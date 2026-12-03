import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { enqueueCheckNow, scheduleMonitor, unscheduleMonitor } from "../../lib/queue";
import { daysAgo, hoursAgo, uptimePercent } from "../../lib/time";
import type { CreateMonitorInput, UpdateMonitorInput } from "./monitor.schema";

async function findOwnedMonitor(userId: string, monitorId: string) {
  // Filtering by userId means users can never read or change someone else's monitor.
  const monitor = await prisma.monitor.findFirst({ where: { id: monitorId, userId } });
  if (!monitor) throw new AppError(404, "Monitor not found");
  return monitor;
}

export async function uptimeSince(monitorIds: string[], since: Date) {
  const rows = await prisma.check.groupBy({
    by: ["monitorId", "isUp"],
    where: { monitorId: { in: monitorIds }, checkedAt: { gte: since } },
    _count: { _all: true },
  });

  const totals = new Map<string, { up: number; total: number }>();
  for (const row of rows) {
    const entry = totals.get(row.monitorId) ?? { up: 0, total: 0 };
    entry.total += row._count._all;
    if (row.isUp) entry.up += row._count._all;
    totals.set(row.monitorId, entry);
  }
  return (monitorId: string) => {
    const entry = totals.get(monitorId);
    return entry ? uptimePercent(entry.up, entry.total) : null;
  };
}

export async function listMonitors(userId: string) {
  const monitors = await prisma.monitor.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  const uptime24h = await uptimeSince(
    monitors.map((m) => m.id),
    hoursAgo(24),
  );
  return monitors.map((monitor) => ({ ...monitor, uptime24h: uptime24h(monitor.id) }));
}

export async function getMonitor(userId: string, monitorId: string) {
  return findOwnedMonitor(userId, monitorId);
}

export async function createMonitor(userId: string, input: CreateMonitorInput) {
  const monitor = await prisma.monitor.create({ data: { ...input, userId } });
  await scheduleMonitor(monitor); // the scheduler runs its first check immediately
  return monitor;
}

export async function updateMonitor(userId: string, monitorId: string, input: UpdateMonitorInput) {
  const existing = await findOwnedMonitor(userId, monitorId);
  const urlChanged = input.url !== undefined && input.url !== existing.url;

  const monitor = await prisma.monitor.update({
    where: { id: monitorId },
    data: urlChanged ? { ...input, status: "PENDING", consecutiveFailures: 0 } : input,
  });

  if (monitor.isPaused) {
    await unscheduleMonitor(monitor.id);
  } else {
    await scheduleMonitor(monitor);
    if (urlChanged && !existing.isPaused) await enqueueCheckNow(monitor.id);
  }
  return monitor;
}

export async function deleteMonitor(userId: string, monitorId: string) {
  await findOwnedMonitor(userId, monitorId);
  await unscheduleMonitor(monitorId);
  await prisma.monitor.delete({ where: { id: monitorId } });
}

export async function checkMonitorNow(userId: string, monitorId: string) {
  await findOwnedMonitor(userId, monitorId);
  await enqueueCheckNow(monitorId);
}

export async function getMonitorStats(userId: string, monitorId: string) {
  const monitor = await findOwnedMonitor(userId, monitorId);
  const last24h = hoursAgo(24);

  const [uptime24h, uptime7d, average, checks, incidents] = await Promise.all([
    uptimeSince([monitorId], last24h),
    uptimeSince([monitorId], daysAgo(7)),
    prisma.check.aggregate({
      where: { monitorId, isUp: true, checkedAt: { gte: last24h } },
      _avg: { responseTimeMs: true },
    }),
    prisma.check.findMany({
      where: { monitorId, checkedAt: { gte: last24h } },
      orderBy: { checkedAt: "asc" },
      select: { id: true, checkedAt: true, isUp: true, statusCode: true, responseTimeMs: true, error: true },
      take: 3000,
    }),
    prisma.incident.findMany({ where: { monitorId }, orderBy: { startedAt: "desc" }, take: 20 }),
  ]);

  return {
    monitor,
    uptime24h: uptime24h(monitorId),
    uptime7d: uptime7d(monitorId),
    avgResponseTimeMs: average._avg.responseTimeMs ? Math.round(average._avg.responseTimeMs) : null,
    checks,
    incidents,
  };
}
