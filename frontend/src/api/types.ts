export type MonitorStatus = "PENDING" | "UP" | "DOWN";

export interface User {
  id: string;
  name: string;
  email: string;
  statusSlug: string;
  alertWebhookUrl: string | null;
}

export interface Monitor {
  id: string;
  name: string;
  url: string;
  intervalSeconds: number;
  isPaused: boolean;
  isPublic: boolean;
  status: MonitorStatus;
  lastCheckedAt: string | null;
  lastResponseTimeMs: number | null;
  createdAt: string;
}

export interface MonitorWithUptime extends Monitor {
  uptime24h: number | null;
}

export interface Check {
  id: string;
  checkedAt: string;
  isUp: boolean;
  statusCode: number | null;
  responseTimeMs: number;
  error: string | null;
}

export interface Incident {
  id: string;
  cause: string;
  startedAt: string;
  resolvedAt: string | null;
}

export interface MonitorStats {
  monitor: Monitor;
  uptime24h: number | null;
  uptime7d: number | null;
  avgResponseTimeMs: number | null;
  checks: Check[];
  incidents: Incident[];
}

export interface MonitorInput {
  name: string;
  url: string;
  intervalSeconds: number;
  isPublic: boolean;
}

export interface MonitorEvent {
  monitorId: string;
  status: MonitorStatus;
  previousStatus: MonitorStatus;
  statusChanged: boolean;
  responseTimeMs: number;
  checkedAt: string;
}

export interface PublicStatusPage {
  name: string;
  overall: "OPERATIONAL" | "DEGRADED";
  monitors: Array<{
    id: string;
    name: string;
    status: MonitorStatus;
    isPaused: boolean;
    uptime24h: number | null;
    history: Array<{ isUp: boolean; checkedAt: string }>;
  }>;
  incidents: Array<Incident & { monitor: { name: string } }>;
}
