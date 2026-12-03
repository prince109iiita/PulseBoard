import type { RequestHandler } from "express";
import { redis } from "../lib/redis";

interface RateLimitOptions {
  prefix: string;
  limit: number;
  windowSeconds: number;
}

// Fixed-window rate limiter stored in Redis, so the limit is shared by every API instance.
export function rateLimit({ prefix, limit, windowSeconds }: RateLimitOptions): RequestHandler {
  return async (req, res, next) => {
    const key = `ratelimit:${prefix}:${req.userId ?? req.ip}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, windowSeconds);

    res.setHeader("X-RateLimit-Limit", limit);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, limit - count));

    if (count > limit) {
      res.status(429).json({ error: "Too many requests, please try again later" });
      return;
    }
    next();
  };
}
