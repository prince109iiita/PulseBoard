import { Link, useNavigate, useParams } from "react-router";
import ResponseTimeChart from "../components/ResponseTimeChart";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import { useCheckNow, useDeleteMonitor, useMonitorStats, useUpdateMonitor } from "../hooks/useMonitors";
import { useNow } from "../hooks/useNow";
import { formatDuration, formatInterval, formatMs, formatUptime, timeAgo, uptimeTone } from "../lib/format";

const buttonClass = "rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50";

export default function MonitorDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const now = useNow();
  const { data, isLoading, isError } = useMonitorStats(id);
  const updateMonitor = useUpdateMonitor(id);
  const deleteMonitor = useDeleteMonitor();
  const checkNow = useCheckNow(id);

  if (isLoading) return <p className="text-slate-500">Loading…</p>;
  if (isError || !data) return <p className="text-slate-500">Monitor not found. <Link to="/" className="text-emerald-700 underline">Back to monitors</Link></p>;

  const { monitor, checks, incidents } = data;
  const recentChecks = checks.slice(-10).reverse();

  function handleDelete() {
    if (!confirm(`Delete "${monitor.name}" and all its history?`)) return;
    deleteMonitor.mutate(monitor.id, { onSuccess: () => navigate("/") });
  }

  return (
    <div className="space-y-6">
      <Link to="/" className="text-sm text-slate-500 hover:text-slate-900">← All monitors</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{monitor.name}</h1>
            <StatusBadge status={monitor.status} isPaused={monitor.isPaused} />
          </div>
          <a href={monitor.url} target="_blank" rel="noreferrer" className="text-sm text-slate-500 hover:underline">{monitor.url}</a>
          <p className="mt-1 text-xs text-slate-400">
            Checked every {formatInterval(monitor.intervalSeconds)} · {monitor.isPublic ? "Shown on public status page" : "Private"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={buttonClass} onClick={() => checkNow.mutate()} disabled={monitor.isPaused || checkNow.isPending}>
            {checkNow.isSuccess ? "Check queued ✓" : "Check now"}
          </button>
          <button className={buttonClass} onClick={() => updateMonitor.mutate({ isPaused: !monitor.isPaused })}>
            {monitor.isPaused ? "Resume" : "Pause"}
          </button>
          <button className={buttonClass} onClick={() => updateMonitor.mutate({ isPublic: !monitor.isPublic })}>
            {monitor.isPublic ? "Make private" : "Make public"}
          </button>
          <button className={`${buttonClass} text-red-600 hover:bg-red-50`} onClick={handleDelete}>Delete</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Uptime (24h)" value={formatUptime(data.uptime24h)} tone={uptimeTone(data.uptime24h)} />
        <StatCard label="Uptime (7 days)" value={formatUptime(data.uptime7d)} tone={uptimeTone(data.uptime7d)} />
        <StatCard label="Avg response (24h)" value={formatMs(data.avgResponseTimeMs)} />
        <StatCard label="Last check" value={timeAgo(monitor.lastCheckedAt, now)} hint={formatMs(monitor.lastResponseTimeMs)} />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-semibold">Response time, last 24 hours</h2>
        <ResponseTimeChart checks={checks} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold">Incidents</h2>
          {incidents.length === 0 ? <p className="text-sm text-slate-500">No incidents recorded. 🎉</p> : null}
          <ul className="space-y-3">
            {incidents.map((incident) => {
              const end = incident.resolvedAt ? new Date(incident.resolvedAt).getTime() : now;
              return (
                <li key={incident.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 p-3">
                  <div>
                    <p className="text-sm font-medium">{incident.cause}</p>
                    <p className="text-xs text-slate-500">Started {new Date(incident.startedAt).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${incident.resolvedAt ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                      {incident.resolvedAt ? "Resolved" : "Ongoing"}
                    </span>
                    <p className="mt-1 text-xs text-slate-400">{formatDuration(end - new Date(incident.startedAt).getTime())}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold">Recent checks</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-400">
              <tr>
                <th className="pb-2 font-medium">Time</th>
                <th className="pb-2 font-medium">Result</th>
                <th className="pb-2 text-right font-medium">Response</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentChecks.map((check) => (
                <tr key={check.id}>
                  <td className="py-2 text-slate-500">{new Date(check.checkedAt).toLocaleTimeString()}</td>
                  <td className={`py-2 ${check.isUp ? "text-emerald-700" : "text-red-600"}`}>
                    {check.isUp ? `✓ ${check.statusCode}` : `✕ ${check.error}`}
                  </td>
                  <td className="py-2 text-right tabular-nums">{formatMs(check.responseTimeMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
