import { Router } from "express";
import { clearAuthCookie, currentUserId, requireAuth, setAuthCookie } from "../../middleware/auth";
import { rateLimit } from "../../middleware/rateLimit";
import { getUser, loginSchema, loginUser, registerSchema, registerUser } from "./auth.service";

export const authRouter = Router();

const authLimiter = rateLimit({ prefix: "auth", limit: 10, windowSeconds: 60 });

authRouter.post("/register", authLimiter, async (req, res) => {
  const user = await registerUser(registerSchema.parse(req.body));
  setAuthCookie(res, user.id);
  res.status(201).json({ user });
});

authRouter.post("/login", authLimiter, async (req, res) => {
  const user = await loginUser(loginSchema.parse(req.body));
  setAuthCookie(res, user.id);
  res.json({ user });
});

authRouter.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  res.json({ user: await getUser(currentUserId(req)) });
});
