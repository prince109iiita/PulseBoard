import { Router } from "express";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { daysAgo, hoursAgo } from "../../lib/time";
import { uptimeSince } from "../monitors/monitor.service";

// Public, no login required: this is the page users share with their own customers.
export const statusRouter = Router();

statusRouter.get("/:slug", async (req, res) => {
  const owner = await prisma.user.findUnique({
    where: { statusSlug: req.params.slug },
    select: { name: true },
  });
  if (!owner) throw new AppError(404, "Status page not found");

  const monitors = await prisma.monitor.findMany({
    where: { user: { statusSlug: req.params.slug }, isPublic: true },
    select: { id: true, name: true, status: true, isPaused: true, lastCheckedAt: true },
    orderBy: { name: "asc" },
  });
  const ids = monitors.map((m) => m.id);

  const [uptime24h, recentChecks, incidents] = await Promise.all([
    uptimeSince(ids, hoursAgo(24)),
    Promise.all(
      ids.map((monitorId) =>
        prisma.check.findMany({
          where: { monitorId },
          orderBy: { checkedAt: "desc" },
          take: 60,
          select: { isUp: true, checkedAt: true },
        }),
      ),
    ),
    prisma.incident.findMany({
      where: { monitorId: { in: ids }, startedAt: { gte: daysAgo(7) } },
      orderBy: { startedAt: "desc" },
      take: 10,
      select: { id: true, cause: true, startedAt: true, resolvedAt: true, monitor: { select: { name: true } } },
    }),
  ]);

  const anyDown = monitors.some((m) => m.status === "DOWN" && !m.isPaused);

  res.json({
    name: owner.name,
    overall: anyDown ? "DEGRADED" : "OPERATIONAL",
    monitors: monitors.map((monitor, index) => ({
      ...monitor,
      uptime24h: uptime24h(monitor.id),
      history: recentChecks[index].reverse(),
    })),
    incidents,
  });
});
