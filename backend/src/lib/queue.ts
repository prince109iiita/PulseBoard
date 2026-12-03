import { Queue } from "bullmq";
import { redis } from "./redis";

export const CHECK_QUEUE = "monitor-checks";
export const MAINTENANCE_QUEUE = "maintenance";
export const MONITOR_EVENTS_CHANNEL = "monitor-events";

export interface CheckJobData {
  monitorId: string;
}

export const checkQueue = new Queue(CHECK_QUEUE, {
  connection: redis,
  defaultJobOptions: { removeOnComplete: 100, removeOnFail: 500 },
});

const schedulerId = (monitorId: string) => `monitor:${monitorId}`;

// A "job scheduler" makes BullMQ enqueue a check job every N milliseconds, forever.
export async function scheduleMonitor(monitor: { id: string; intervalSeconds: number }) {
  await checkQueue.upsertJobScheduler(
    schedulerId(monitor.id),
    { every: monitor.intervalSeconds * 1000 },
    { name: "check", data: { monitorId: monitor.id } satisfies CheckJobData },
  );
}

export async function unscheduleMonitor(monitorId: string) {
  await checkQueue.removeJobScheduler(schedulerId(monitorId));
}

export async function enqueueCheckNow(monitorId: string) {
  await checkQueue.add("check", { monitorId } satisfies CheckJobData);
}
