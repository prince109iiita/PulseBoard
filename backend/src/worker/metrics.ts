import http from "node:http";
import client from "prom-client";
import { prisma } from "../lib/prisma";

export const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry, prefix: "pulseboard_worker_" });

export const checksTotal = new client.Counter({
  name: "pulseboard_checks_total",
  help: "Number of monitor checks performed",
  labelNames: ["result"],
  registers: [registry],
});

export const checkDuration = new client.Histogram({
  name: "pulseboard_check_duration_seconds",
  help: "Response time of monitored targets",
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10],
  registers: [registry],
});

new client.Gauge({
  name: "pulseboard_monitors",
  help: "Number of monitors by current status",
  labelNames: ["status"],
  registers: [registry],
  async collect() {
    const rows = await prisma.monitor.groupBy({ by: ["status"], where: { isPaused: false }, _count: { _all: true } });
    this.reset();
    for (const status of ["PENDING", "UP", "DOWN"]) {
      this.set({ status }, rows.find((row) => row.status === status)?._count._all ?? 0);
    }
  },
});

export function startMetricsServer(port: number) {
  return http
    .createServer(async (req, res) => {
      if (req.url !== "/metrics") {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { "Content-Type": registry.contentType });
      res.end(await registry.metrics());
    })
    .listen(port);
}
