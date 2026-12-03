import { Area, CartesianGrid, ComposedChart, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import type { Check } from "../api/types";
import { formatMs } from "../lib/format";

const timeLabel = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function ResponseTimeChart({ checks }: { checks: Check[] }) {
  if (checks.length === 0) {
    return <div className="grid h-64 place-items-center text-sm text-slate-400">No checks yet. The first one is on its way.</div>;
  }

  const data = checks.map((check) => ({
    time: new Date(check.checkedAt).getTime(),
    responseTime: check.isUp ? check.responseTimeMs : null,
    failure: check.isUp ? null : 0,
    error: check.error,
  }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="responseFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={timeLabel} tick={{ fontSize: 12, fill: "#64748b" }} />
        <YAxis tickFormatter={(v: number) => formatMs(v)} tick={{ fontSize: 12, fill: "#64748b" }} width={56} />
        <Tooltip
          labelFormatter={(v: number) => new Date(v).toLocaleString()}
          formatter={(value: number, name: string, item) =>
            name === "failure" ? [item.payload.error ?? "Failed", "Down"] : [formatMs(value), "Response time"]
          }
        />
        <Area type="monotone" dataKey="responseTime" stroke="#10b981" strokeWidth={2} fill="url(#responseFill)" connectNulls={false} isAnimationActive={false} />
        <Scatter dataKey="failure" fill="#ef4444" isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
