import type { MonitorStatus } from "../api/types";

const styles = {
  UP: { label: "Up", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500" },
  DOWN: { label: "Down", badge: "bg-red-50 text-red-700 ring-red-600/20", dot: "bg-red-500" },
  PENDING: { label: "Pending", badge: "bg-slate-100 text-slate-600 ring-slate-500/20", dot: "bg-slate-400" },
  PAUSED: { label: "Paused", badge: "bg-amber-50 text-amber-700 ring-amber-600/20", dot: "bg-amber-400" },
};

export function StatusDot({ status, isPaused = false }: { status: MonitorStatus; isPaused?: boolean }) {
  const key = isPaused ? "PAUSED" : status;
  return (
    <span className="relative flex size-3">
      {key === "UP" || key === "DOWN" ? (
        <span className={`absolute inline-flex size-full animate-ping rounded-full opacity-60 ${styles[key].dot}`} />
      ) : null}
      <span className={`relative inline-flex size-3 rounded-full ${styles[key].dot}`} />
    </span>
  );
}

export default function StatusBadge({ status, isPaused = false }: { status: MonitorStatus; isPaused?: boolean }) {
  const style = styles[isPaused ? "PAUSED" : status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style.badge}`}>
      <span className={`size-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}
