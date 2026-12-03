import { env } from "../config/env";
import { assertPublicUrl } from "../lib/urlGuard";

export interface CheckResult {
  isUp: boolean;
  statusCode: number | null;
  responseTimeMs: number;
  error: string | null;
}

function describeError(err: unknown, timeoutMs: number): string {
  if (!(err instanceof Error)) return "Unknown error";
  if (err.name === "TimeoutError") return `Timed out after ${timeoutMs}ms`;
  // fetch() wraps the real reason (DNS failure, refused connection, TLS error...) in err.cause
  const cause = err.cause as { code?: string; message?: string } | undefined;
  if (cause?.code) return `Connection failed (${cause.code})`;
  return cause?.message ?? err.message;
}

// Sends one HTTP request and measures how long it takes. Any status below 400 counts as "up".
export async function runHttpCheck(url: string, timeoutMs = env.CHECK_TIMEOUT_MS): Promise<CheckResult> {
  const startedAt = performance.now();
  const elapsed = () => Math.round(performance.now() - startedAt);

  try {
    if (!env.ALLOW_PRIVATE_TARGETS) await assertPublicUrl(url);

    const res = await fetch(url, {
      method: "GET",
      redirect: "manual", // don't follow redirects: a redirect could point at an internal address
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "User-Agent": "PulseBoard-Monitor/1.0" },
    });
    await res.body?.cancel(); // we only need the status code, not the page content
    const isUp = res.status < 400;

    return { isUp, statusCode: res.status, responseTimeMs: elapsed(), error: isUp ? null : `HTTP ${res.status}` };
  } catch (err) {
    return { isUp: false, statusCode: null, responseTimeMs: elapsed(), error: describeError(err, timeoutMs) };
  }
}
