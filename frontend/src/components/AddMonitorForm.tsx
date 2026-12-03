import { type FormEvent, useState } from "react";
import { errorMessage } from "../api/client";
import { useCreateMonitor } from "../hooks/useMonitors";

const intervals = [
  { value: 30, label: "Every 30 seconds" },
  { value: 60, label: "Every minute" },
  { value: 300, label: "Every 5 minutes" },
  { value: 600, label: "Every 10 minutes" },
];

export const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

export default function AddMonitorForm({ onDone }: { onDone: () => void }) {
  const createMonitor = useCreateMonitor();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("https://");
  const [intervalSeconds, setIntervalSeconds] = useState(60);
  const [isPublic, setIsPublic] = useState(true);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    createMonitor.mutate({ name, url, intervalSeconds, isPublic }, { onSuccess: onDone });
  }

  return (
    <form onSubmit={handleSubmit} className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 font-semibold">New monitor</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">Name</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="My website" required />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">URL to check</span>
          <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} type="url" required />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">Check frequency</span>
          <select className={inputClass} value={intervalSeconds} onChange={(e) => setIntervalSeconds(Number(e.target.value))}>
            {intervals.map((i) => (
              <option key={i.value} value={i.value}>{i.label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-600">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="size-4 accent-emerald-600" />
          Show on my public status page
        </label>
      </div>
      {createMonitor.isError ? <p className="mt-3 text-sm text-red-600">{errorMessage(createMonitor.error)}</p> : null}
      <div className="mt-5 flex gap-2">
        <button
          type="submit"
          disabled={createMonitor.isPending}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {createMonitor.isPending ? "Creating…" : "Create monitor"}
        </button>
        <button type="button" onClick={onDone} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
          Cancel
        </button>
      </div>
    </form>
  );
}
