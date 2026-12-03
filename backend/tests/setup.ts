import { afterAll, beforeEach } from "vitest";
import { prisma } from "../src/lib/prisma";
import { checkQueue } from "../src/lib/queue";
import { redis } from "../src/lib/redis";

beforeEach(async () => {
  await prisma.user.deleteMany(); // cascades to monitors, checks and incidents
  await redis.flushdb();
});

afterAll(async () => {
  await checkQueue.close();
  await prisma.$disconnect();
  await redis.quit();
});
