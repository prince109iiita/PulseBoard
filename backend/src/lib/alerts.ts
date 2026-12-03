import { env } from "../config/env";
import { assertPublicUrl } from "./urlGuard";

// Works with Discord ("content") and Slack ("text") incoming webhooks.
export async function sendWebhookAlert(webhookUrl: string, message: string): Promise<void> {
  if (!env.ALLOW_PRIVATE_TARGETS) await assertPublicUrl(webhookUrl);

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: message, text: message }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`Webhook responded with HTTP ${res.status}`);
}

export function downMessage(monitor: { name: string; url: string }, cause: string) {
  return `🔴 **${monitor.name}** is DOWN\n${monitor.url}\nReason: ${cause}`;
}

export function recoveredMessage(monitor: { name: string; url: string }, downSince: Date | null) {
  const minutes = downSince ? Math.max(1, Math.round((Date.now() - downSince.getTime()) / 60000)) : null;
  return `🟢 **${monitor.name}** is back UP\n${monitor.url}${minutes ? `\nDowntime: ~${minutes} min` : ""}`;
}
