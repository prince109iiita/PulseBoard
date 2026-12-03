import { useState } from "react";
import { Link } from "react-router";
import AddMonitorForm from "../components/AddMonitorForm";
import StatCard from "../components/StatCard";
import StatusBadge, { StatusDot } from "../components/StatusBadge";
import { useMonitors } from "../hooks/useMonitors";
import { useNow } from "../hooks/useNow";
import { formatInterval, formatMs, formatUptime, timeAgo, uptimeTone } from "../lib/format";

export default function Dashboard() {
  const { data: monitors = [], isLoading } = useMonitors();
  const [showForm, setShowForm] = useState(false);
  const now = useNow();

  const active = monitors.filter((m) => !m.isPaused);
  const down = active.filter((m) => m.status === "DOWN").length;
  const withUptime = active.filter((m) => m.uptime24h !== null);
  const avgUptime = withUptime.length ? withUptime.reduce((sum, m) => sum + (m.uptime24h ?? 0), 0) / withUptime.length : null;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Monitors</h1>
          <p className="text-sm text-slate-500">Live status of everything you're watching.</p>
        </div>
        {!showForm ? (
          <button onClick={() => setShowForm(true)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700">
            + Add monitor
          </button>
        ) : null}
      </div>

      {showForm ? <AddMonitorForm onDone={() => setShowForm(false)} /> : null}

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Monitors" value={monitors.length} hint={`${monitors.length - active.length} paused`} />
        <StatCard label="Up" value={active.filter((m) => m.status === "UP").length} tone="text-emerald-600" />
        <StatCard label="Down" value={down} tone={down ? "text-red-600" : ""} />
        <StatCard label="Avg uptime (24h)" value={formatUptime(avgUptime === null ? null : Math.round(avgUptime * 100) / 100)} tone={uptimeTone(avgUptime)} />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading ? <p className="p-6 text-sm text-slate-500">Loading monitors…</p> : null}
        {!isLoading && monitors.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium">No monitors yet</p>
            <p className="text-sm text-slate-500">Add your first website or API to start tracking its uptime.</p>
          </div>
        ) : null}
        <ul className="divide-y divide-slate-100">
          {monitors.map((monitor) => (
            <li key={monitor.id}>
              <Link to={`/monitors/${monitor.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50">
                <StatusDot status={monitor.status} isPaused={monitor.isPaused} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{monitor.name}</p>
                  <p className="truncate text-sm text-slate-500">{monitor.url}</p>
                </div>
                <div className="hidden w-24 text-right text-sm sm:block">
                  <p className={`font-medium tabular-nums ${uptimeTone(monitor.uptime24h)}`}>{formatUptime(monitor.uptime24h)}</p>
                  <p className="text-xs text-slate-400">uptime 24h</p>
                </div>
                <div className="hidden w-24 text-right text-sm md:block">
                  <p className="font-medium tabular-nums">{formatMs(monitor.lastResponseTimeMs)}</p>
                  <p className="text-xs text-slate-400">every {formatInterval(monitor.intervalSeconds)}</p>
                </div>
                <div className="hidden w-24 text-right text-xs text-slate-400 lg:block">{timeAgo(monitor.lastCheckedAt, now)}</div>
                <div className="w-20 text-right">
                  <StatusBadge status={monitor.status} isPaused={monitor.isPaused} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
