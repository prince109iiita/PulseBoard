import { PrismaClient, type MonitorStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const HOUR = 3_600_000;
const POINT_EVERY_MS = 5 * 60_000; // history points every 5 minutes

interface SeedMonitor {
  name: string;
  url: string;
  intervalSeconds: number;
  isPublic: boolean;
  isPaused?: boolean;
  baseResponseMs: number;
  // Outage windows in "hours ago": [start, end]. end = 0 means it's still down.
  outages: Array<[number, number]>;
  cause?: string;
}

const monitors: SeedMonitor[] = [
  { name: "Marketing Website", url: "https://www.example.com", intervalSeconds: 60, isPublic: true, baseResponseMs: 120, outages: [] },
  { name: "GitHub", url: "https://github.com", intervalSeconds: 60, isPublic: true, baseResponseMs: 260, outages: [[6, 5.75]], cause: "Timed out after 10000ms" },
  { name: "Google Search", url: "https://www.google.com", intervalSeconds: 300, isPublic: true, baseResponseMs: 90, outages: [] },
  { name: "Payments API (staging)", url: "https://httpbin.org/status/503", intervalSeconds: 60, isPublic: false, baseResponseMs: 340, outages: [[0.4, 0]], cause: "HTTP 503" },
  { name: "Docs Site", url: "https://developer.mozilla.org", intervalSeconds: 600, isPublic: false, isPaused: true, baseResponseMs: 180, outages: [] },
];

function responseTime(base: number) {
  const spike = Math.random() < 0.03 ? base * 3 : 0;
  return Math.round(base * (0.8 + Math.random() * 0.5) + spike);
}

async function main() {
  await prisma.user.deleteMany({ where: { email: "demo@pulseboard.dev" } });

  const user = await prisma.user.create({
    data: {
      name: "Acme Inc",
      email: "demo@pulseboard.dev",
      passwordHash: await bcrypt.hash("password123", 10),
      statusSlug: "acme",
    },
  });

  const now = Date.now();

  for (const seed of monitors) {
    const inOutage = (t: number) => seed.outages.some(([start, end]) => t >= now - start * HOUR && t <= now - end * HOUR);
    const isDownNow = seed.outages.some(([, end]) => end === 0);
    const status: MonitorStatus = seed.isPaused ? "UP" : isDownNow ? "DOWN" : "UP";

    const checks = [];
    for (let t = now - 24 * HOUR; t <= now; t += POINT_EVERY_MS) {
      const down = inOutage(t);
      checks.push({
        isUp: !down,
        statusCode: down ? (seed.cause === "HTTP 503" ? 503 : null) : 200,
        responseTimeMs: down && seed.cause?.startsWith("Timed out") ? 10_000 : responseTime(seed.baseResponseMs),
        error: down ? (seed.cause ?? "Unknown error") : null,
        checkedAt: new Date(t),
      });
    }
    const last = checks[checks.length - 1];

    const monitor = await prisma.monitor.create({
      data: {
        userId: user.id,
        name: seed.name,
        url: seed.url,
        intervalSeconds: seed.intervalSeconds,
        isPublic: seed.isPublic,
        isPaused: seed.isPaused ?? false,
        status,
        consecutiveFailures: isDownNow ? 5 : 0,
        lastCheckedAt: last.checkedAt,
        lastResponseTimeMs: last.responseTimeMs,
      },
    });

    await prisma.check.createMany({ data: checks.map((check) => ({ ...check, monitorId: monitor.id })) });
    await prisma.incident.createMany({
      data: seed.outages.map(([start, end]) => ({
        monitorId: monitor.id,
        cause: seed.cause ?? "Unknown error",
        startedAt: new Date(now - start * HOUR),
        resolvedAt: end === 0 ? null : new Date(now - end * HOUR),
      })),
    });
  }

  console.log("Seeded demo account: demo@pulseboard.dev / password123 (status page: /status/acme)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
