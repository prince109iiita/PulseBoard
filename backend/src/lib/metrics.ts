import type { RequestHandler } from "express";
import client from "prom-client";

export const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry, prefix: "pulseboard_api_" });

const httpDuration = new client.Histogram({
  name: "pulseboard_api_http_request_duration_seconds",
  help: "Duration of HTTP requests handled by the API",
  labelNames: ["method", "route", "status"],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
  registers: [registry],
});

export const metricsMiddleware: RequestHandler = (req, res, next) => {
  const stopTimer = httpDuration.startTimer();
  res.on("finish", () => {
    // Use the route pattern ("/api/monitors/:id"), not the real URL, to keep label counts small.
    const route = req.route ? `${req.baseUrl}${req.route.path}` : "unmatched";
    stopTimer({ method: req.method, route, status: String(res.statusCode) });
  });
  next();
};
