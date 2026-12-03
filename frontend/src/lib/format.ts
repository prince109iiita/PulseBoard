export function formatUptime(value: number | null): string {
  if (value === null) return "—";
  return value === 100 ? "100%" : `${value.toFixed(2)}%`;
}

export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
}

export function timeAgo(date: string | null, now = Date.now()): string {
  if (!date) return "never";
  const seconds = Math.round((now - new Date(date).getTime()) / 1000);
  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function formatDuration(ms: number): string {
  if (ms < 60_000) return "< 1 min";
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function formatInterval(seconds: number): string {
  return seconds < 60 ? `${seconds}s` : `${seconds / 60} min`;
}

export function uptimeTone(value: number | null): string {
  if (value === null) return "text-slate-400";
  if (value >= 99) return "text-emerald-600";
  if (value >= 95) return "text-amber-600";
  return "text-red-600";
}
