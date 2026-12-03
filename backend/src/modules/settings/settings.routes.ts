import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { sendWebhookAlert } from "../../lib/alerts";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { currentUserId, requireAuth } from "../../middleware/auth";
import { rateLimit } from "../../middleware/rateLimit";
import { getUser } from "../auth/auth.service";

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

const updateSettingsSchema = z.object({
  statusSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{3,40}$/, "Use 3-40 lowercase letters, numbers or dashes")
    .optional(),
  alertWebhookUrl: z
    .union([z.string().trim().url("Enter a valid webhook URL"), z.literal("")])
    .optional()
    .transform((value) => (value === "" ? null : value)),
});

settingsRouter.patch("/", async (req, res) => {
  const input = updateSettingsSchema.parse(req.body);
  try {
    await prisma.user.update({ where: { id: currentUserId(req) }, data: input });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "That status page address is already taken");
    }
    throw err;
  }
  res.json({ user: await getUser(currentUserId(req)) });
});

settingsRouter.post("/test-alert", rateLimit({ prefix: "test-alert", limit: 5, windowSeconds: 60 }), async (req, res) => {
  const user = await getUser(currentUserId(req));
  if (!user.alertWebhookUrl) throw new AppError(400, "Save a webhook URL first");
  try {
    await sendWebhookAlert(user.alertWebhookUrl, "✅ Test alert from PulseBoard. Your alerts are working!");
  } catch (err) {
    throw new AppError(502, `Webhook failed: ${(err as Error).message}`);
  }
  res.json({ message: "Test alert sent" });
});
