import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { isPrivateIp } from "../src/lib/urlGuard";
import { runHttpCheck } from "../src/worker/checker";
import { nextStatus, processMonitorCheck } from "../src/worker/processCheck";
import { loggedInAgent, startTargetServer } from "./helpers";

let target: Awaited<ReturnType<typeof startTargetServer>>;

beforeAll(async () => {
  target = await startTargetServer();
});
afterAll(() => target.close());

describe("runHttpCheck", () => {
  it("reports a healthy site as up with its response time", async () => {
    target.state.status = 200;
    const result = await runHttpCheck(target.url);
    expect(result).toMatchObject({ isUp: true, statusCode: 200, error: null });
    expect(result.responseTimeMs).toBeGreaterThanOrEqual(0);
  });

  it("reports HTTP 5xx as down", async () => {
    target.state.status = 503;
    expect(await runHttpCheck(target.url)).toMatchObject({ isUp: false, statusCode: 503, error: "HTTP 503" });
  });

  it("reports connection failures as down", async () => {
    const closed = await startTargetServer();
    await closed.close(); // nothing is listening on this port any more
    const result = await runHttpCheck(closed.url);
    expect(result.isUp).toBe(false);
    expect(result.error).toContain("ECONNREFUSED");
  });
});

describe("nextStatus (false-alarm protection)", () => {
  it("needs FAILURE_THRESHOLD failures in a row before going DOWN", () => {
    expect(nextStatus("UP", false, 1)).toBe("UP");
    expect(nextStatus("UP", false, 2)).toBe("DOWN");
    expect(nextStatus("DOWN", true, 0)).toBe("UP");
  });
});

describe("processMonitorCheck", () => {
  it("opens an incident when a site goes down and resolves it on recovery", async () => {
    const { user } = await loggedInAgent();
    const monitor = await prisma.monitor.create({
      data: { userId: user.id, name: "Target", url: target.url },
    });

    target.state.status = 200;
    expect((await processMonitorCheck(monitor.id))?.status).toBe("UP");

    target.state.status = 500;
    expect((await processMonitorCheck(monitor.id))?.status).toBe("UP"); // first failure: not yet down
    const down = await processMonitorCheck(monitor.id);
    expect(down).toMatchObject({ status: "DOWN", statusChanged: true });

    let incidents = await prisma.incident.findMany({ where: { monitorId: monitor.id } });
    expect(incidents).toHaveLength(1);
    expect(incidents[0]).toMatchObject({ cause: "HTTP 500", resolvedAt: null });

    target.state.status = 200;
    expect((await processMonitorCheck(monitor.id))?.status).toBe("UP");
    incidents = await prisma.incident.findMany({ where: { monitorId: monitor.id } });
    expect(incidents[0].resolvedAt).not.toBeNull();

    expect(await prisma.check.count({ where: { monitorId: monitor.id } })).toBe(4);
  });

  it("skips paused monitors", async () => {
    const { user } = await loggedInAgent();
    const monitor = await prisma.monitor.create({
      data: { userId: user.id, name: "Paused", url: target.url, isPaused: true },
    });
    expect(await processMonitorCheck(monitor.id)).toBeNull();
  });
});

describe("SSRF protection", () => {
  it("detects private and internal addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.5", "192.168.1.1", "169.254.169.254", "::1", "::ffff:10.0.0.1"]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
    for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"]) {
      expect(isPrivateIp(ip), ip).toBe(false);
    }
  });
});
