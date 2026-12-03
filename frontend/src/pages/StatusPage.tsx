import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { api } from "../api/client";
import type { PublicStatusPage } from "../api/types";
import Logo from "../components/Logo";
import UptimeBars from "../components/UptimeBars";
import { formatDuration, formatUptime } from "../lib/format";

export default function StatusPage() {
  const { slug = "" } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["status-page", slug],
    queryFn: () => api<PublicStatusPage>(`/status/${slug}`),
    refetchInterval: 30_000,
  });

  if (isLoading) return <div className="grid h-screen place-items-center text-slate-500">Loading status…</div>;
  if (isError || !data) return <div className="grid h-screen place-items-center text-slate-500">Status page not found.</div>;

  const operational = data.overall === "OPERATIONAL";

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-8 text-3xl font-semibold">{data.name} status</h1>

      <div className={`mb-8 rounded-xl p-5 text-lg font-medium text-white shadow-sm ${operational ? "bg-emerald-500" : "bg-amber-500"}`}>
        {operational ? "✓ All systems operational" : "⚠ Some systems are experiencing issues"}
      </div>

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
        {data.monitors.length === 0 ? <p className="p-5 text-sm text-slate-500">No public services yet.</p> : null}
        {data.monitors.map((monitor) => {
          const label = monitor.isPaused ? "Paused" : monitor.status === "DOWN" ? "Down" : monitor.status === "UP" ? "Operational" : "Checking…";
          const tone = monitor.isPaused ? "text-slate-400" : monitor.status === "DOWN" ? "text-red-600" : "text-emerald-600";
          return (
            <div key={monitor.id} className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <p className="font-medium">{monitor.name}</p>
                <p className={`text-sm font-medium ${tone}`}>{label}</p>
              </div>
              <UptimeBars history={monitor.history} />
              <div className="flex justify-between text-xs text-slate-400">
                <span>Recent checks</span>
                <span>{formatUptime(monitor.uptime24h)} uptime (24h)</span>
                <span>Now</span>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mt-10 mb-4 text-lg font-semibold">Past incidents (7 days)</h2>
      {data.incidents.length === 0 ? <p className="text-sm text-slate-500">No incidents reported.</p> : null}
      <ul className="space-y-3">
        {data.incidents.map((incident) => (
          <li key={incident.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
            <p className="font-medium">
              {incident.monitor.name}: {incident.resolvedAt ? "Resolved" : "Investigating"}
            </p>
            <p className="text-slate-500">
              {incident.cause} · started {new Date(incident.startedAt).toLocaleString()}
              {incident.resolvedAt
                ? ` · lasted ${formatDuration(new Date(incident.resolvedAt).getTime() - new Date(incident.startedAt).getTime())}`
                : ""}
            </p>
          </li>
        ))}
      </ul>

      <footer className="mt-12 flex justify-center text-sm text-slate-400">
        <span className="flex items-center gap-2">Powered by <Logo className="text-slate-600" /></span>
      </footer>
    </div>
  );
}
