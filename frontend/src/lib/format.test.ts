import { describe, expect, it } from "vitest";
import { formatDuration, formatInterval, formatMs, formatUptime, timeAgo, uptimeTone } from "./format";

describe("format helpers", () => {
  it("formats uptime", () => {
    expect(formatUptime(null)).toBe("—");
    expect(formatUptime(100)).toBe("100%");
    expect(formatUptime(99.5)).toBe("99.50%");
  });

  it("formats response times", () => {
    expect(formatMs(120)).toBe("120ms");
    expect(formatMs(2500)).toBe("2.5s");
    expect(formatMs(null)).toBe("—");
  });

  it("formats relative times", () => {
    const now = Date.parse("2026-01-01T12:00:00Z");
    expect(timeAgo(null, now)).toBe("never");
    expect(timeAgo("2026-01-01T11:59:58Z", now)).toBe("just now");
    expect(timeAgo("2026-01-01T11:59:30Z", now)).toBe("30s ago");
    expect(timeAgo("2026-01-01T11:45:00Z", now)).toBe("15m ago");
    expect(timeAgo("2026-01-01T09:00:00Z", now)).toBe("3h ago");
  });

  it("formats durations and intervals", () => {
    expect(formatDuration(30_000)).toBe("< 1 min");
    expect(formatDuration(12 * 60_000)).toBe("12 min");
    expect(formatDuration(90 * 60_000)).toBe("1h 30m");
    expect(formatInterval(30)).toBe("30s");
    expect(formatInterval(300)).toBe("5 min");
  });

  it("colours uptime by health", () => {
    expect(uptimeTone(99.9)).toContain("emerald");
    expect(uptimeTone(97)).toContain("amber");
    expect(uptimeTone(80)).toContain("red");
  });
});
