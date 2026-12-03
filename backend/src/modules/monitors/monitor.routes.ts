import { Router } from "express";
import { currentUserId, requireAuth } from "../../middleware/auth";
import { rateLimit } from "../../middleware/rateLimit";
import { createMonitorSchema, updateMonitorSchema } from "./monitor.schema";
import * as monitors from "./monitor.service";

export const monitorRouter = Router();

monitorRouter.use(requireAuth);

monitorRouter.get("/", async (req, res) => {
  res.json({ monitors: await monitors.listMonitors(currentUserId(req)) });
});

monitorRouter.post("/", rateLimit({ prefix: "create-monitor", limit: 20, windowSeconds: 60 }), async (req, res) => {
  const monitor = await monitors.createMonitor(currentUserId(req), createMonitorSchema.parse(req.body));
  res.status(201).json({ monitor });
});

monitorRouter.get("/:id", async (req, res) => {
  res.json({ monitor: await monitors.getMonitor(currentUserId(req), req.params.id) });
});

monitorRouter.patch("/:id", async (req, res) => {
  const input = updateMonitorSchema.parse(req.body);
  res.json({ monitor: await monitors.updateMonitor(currentUserId(req), req.params.id, input) });
});

monitorRouter.delete("/:id", async (req, res) => {
  await monitors.deleteMonitor(currentUserId(req), req.params.id);
  res.status(204).end();
});

monitorRouter.get("/:id/stats", async (req, res) => {
  res.json(await monitors.getMonitorStats(currentUserId(req), req.params.id));
});

monitorRouter.post("/:id/check", rateLimit({ prefix: "check-now", limit: 10, windowSeconds: 60 }), async (req, res) => {
  await monitors.checkMonitorNow(currentUserId(req), String(req.params.id));
  res.status(202).json({ message: "Check queued" });
});
