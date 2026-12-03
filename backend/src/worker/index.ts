import { Queue, Worker } from "bullmq";
import { env } from "../config/env";
import { logger } from "../lib/logger";
import { prisma } from "../lib/prisma";
import { CHECK_QUEUE, type CheckJobData, MAINTENANCE_QUEUE, checkQueue, scheduleMonitor, unscheduleMonitor } from "../lib/queue";
import { createRedis, redis } from "../lib/redis";
import { daysAgo } from "../lib/time";
import { checkDuration, checksTotal, startMetricsServer } from "./metrics";
import { processMonitorCheck } from "./processCheck";

// Make sure every active monitor has a schedule in Redis (e.g. after Redis was wiped or data was seeded).
async function syncSchedules() {
  const monitors = await prisma.monitor.findMany({ select: { id: true, intervalSeconds: true, isPaused: true } });
  for (const monitor of monitors) {
    if (monitor.isPaused) await unscheduleMonitor(monitor.id);
    else await scheduleMonitor(monitor);
  }
  logger.info(`Synced schedules for ${monitors.length} monitors`);
}

async function main() {
  const connection = createRedis();

  const checkWorker = new Worker<CheckJobData>(
    CHECK_QUEUE,
    async (job) => {
      const result = await processMonitorCheck(job.data.monitorId);
      if (!result) return;
      checksTotal.inc({ result: result.check.isUp ? "up" : "down" });
      checkDuration.observe(result.check.responseTimeMs / 1000);
      if (result.statusChanged) logger.info({ monitorId: job.data.monitorId, status: result.status }, "Monitor status changed");
    },
    { connection, concurrency: env.WORKER_CONCURRENCY },
  );
  checkWorker.on("failed", (job, err) => logger.error({ err, jobId: job?.id }, "Check job failed"));

  const maintenanceQueue = new Queue(MAINTENANCE_QUEUE, { connection });
  const maintenanceWorker = new Worker(
    MAINTENANCE_QUEUE,
    async () => {
      const { count } = await prisma.check.deleteMany({ where: { checkedAt: { lt: daysAgo(env.CHECK_RETENTION_DAYS) } } });
      logger.info(`Retention cleanup removed ${count} old checks`);
    },
    { connection },
  );
  await maintenanceQueue.upsertJobScheduler("cleanup-old-checks", { pattern: "0 3 * * *" }, { name: "cleanup" });

  await syncSchedules();
  const metricsServer = startMetricsServer(env.WORKER_METRICS_PORT);
  logger.info(`Worker started (concurrency ${env.WORKER_CONCURRENCY}, metrics on :${env.WORKER_METRICS_PORT}/metrics)`);

  async function shutdown() {
    logger.info("Worker shutting down");
    metricsServer.close();
    await Promise.all([checkWorker.close(), maintenanceWorker.close()]);
    await Promise.all([maintenanceQueue.close(), checkQueue.close()]);
    await Promise.all([prisma.$disconnect(), connection.quit(), redis.quit()]);
    process.exit(0);
  }
  process.on("SIGTERM", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
}

main().catch((err) => {
  logger.error({ err }, "Worker failed to start");
  process.exit(1);
});
