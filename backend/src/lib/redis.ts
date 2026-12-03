import { Redis } from "ioredis";
import { env } from "../config/env";

// BullMQ workers need maxRetriesPerRequest: null so blocking commands never time out.
export function createRedis() {
  return new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
}

export const redis = createRedis();
