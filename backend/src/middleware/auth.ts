import type { Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../lib/errors";

export const AUTH_COOKIE = "pb_token";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function signToken(userId: string) {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: "7d" });
}

export function verifyToken(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    return typeof payload === "object" && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

// httpOnly = JavaScript in the browser cannot read the token, which protects it from XSS attacks.
export function setAuthCookie(res: Response, userId: string) {
  res.cookie(AUTH_COOKIE, signToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.COOKIE_SECURE,
    maxAge: SEVEN_DAYS_MS,
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(AUTH_COOKIE, { httpOnly: true, sameSite: "lax", secure: env.COOKIE_SECURE });
}

export const requireAuth: RequestHandler = (req, res, next) => {
  const userId = verifyToken(req.cookies?.[AUTH_COOKIE]);
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  req.userId = userId;
  next();
};

export function currentUserId(req: Request): string {
  if (!req.userId) throw new AppError(401, "Not authenticated");
  return req.userId;
}
