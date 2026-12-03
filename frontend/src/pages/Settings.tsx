import { type FormEvent, useState } from "react";
import { errorMessage } from "../api/client";
import { inputClass } from "../components/AddMonitorForm";
import { useMe, useTestAlert, useUpdateSettings } from "../hooks/useAuth";

const saveButton = "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60";

export default function Settings() {
  const { data: user } = useMe();
  const updateSlug = useUpdateSettings();
  const updateWebhook = useUpdateSettings();
  const testAlert = useTestAlert();
  const [slug, setSlug] = useState(user?.statusSlug ?? "");
  const [webhook, setWebhook] = useState(user?.alertWebhookUrl ?? "");

  if (!user) return null;
  const statusUrl = `${window.location.origin}/status/${user.statusSlug}`;

  function saveSlug(e: FormEvent) {
    e.preventDefault();
    updateSlug.mutate({ statusSlug: slug });
  }

  function saveWebhook(e: FormEvent) {
    e.preventDefault();
    updateWebhook.mutate({ alertWebhookUrl: webhook });
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <form onSubmit={saveSlug} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="font-semibold">Public status page</h2>
          <p className="text-sm text-slate-500">Share this page with your users so they can see if your services are working.</p>
        </div>
        <div className="flex items-center rounded-lg border border-slate-300 text-sm shadow-sm focus-within:border-emerald-500">
          <span className="pl-3 text-slate-400">{window.location.origin}/status/</span>
          <input value={slug} onChange={(e) => setSlug(e.target.value)} className="flex-1 bg-transparent px-1 py-2 outline-none" />
        </div>
        {updateSlug.isError ? <p className="text-sm text-red-600">{errorMessage(updateSlug.error)}</p> : null}
        <div className="flex items-center gap-4">
          <button className={saveButton} disabled={updateSlug.isPending}>Save</button>
          {updateSlug.isSuccess ? <span className="text-sm text-emerald-700">Saved ✓</span> : null}
          <a href={statusUrl} target="_blank" rel="noreferrer" className="text-sm text-emerald-700 hover:underline">Open status page ↗</a>
        </div>
      </form>

      <form onSubmit={saveWebhook} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="font-semibold">Downtime alerts</h2>
          <p className="text-sm text-slate-500">
            Paste a Discord or Slack incoming webhook URL. We'll post a message when a monitor goes down and when it recovers.
          </p>
        </div>
        <input
          className={inputClass}
          value={webhook}
          onChange={(e) => setWebhook(e.target.value)}
          placeholder="https://discord.com/api/webhooks/..."
        />
        {updateWebhook.isError ? <p className="text-sm text-red-600">{errorMessage(updateWebhook.error)}</p> : null}
        {testAlert.isError ? <p className="text-sm text-red-600">{errorMessage(testAlert.error)}</p> : null}
        <div className="flex items-center gap-3">
          <button className={saveButton} disabled={updateWebhook.isPending}>Save</button>
          <button
            type="button"
            onClick={() => testAlert.mutate()}
            disabled={!user.alertWebhookUrl || testAlert.isPending}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Send test alert
          </button>
          {updateWebhook.isSuccess ? <span className="text-sm text-emerald-700">Saved ✓</span> : null}
          {testAlert.isSuccess ? <span className="text-sm text-emerald-700">Test alert sent ✓</span> : null}
        </div>
      </form>
    </div>
  );
}
