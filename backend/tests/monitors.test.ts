import request from "supertest";
import { describe, expect, it } from "vitest";
import { checkQueue } from "../src/lib/queue";
import { app, loggedInAgent } from "./helpers";

const validMonitor = { name: "Example", url: "https://example.com", intervalSeconds: 60 };

describe("monitors API", () => {
  it("requires authentication", async () => {
    await request(app).get("/api/monitors").expect(401);
  });

  it("creates a monitor and schedules its checks", async () => {
    const { agent } = await loggedInAgent();
    const res = await agent.post("/api/monitors").send(validMonitor).expect(201);

    expect(res.body.monitor).toMatchObject({ name: "Example", status: "PENDING", isPaused: false });
    const schedulers = await checkQueue.getJobSchedulers();
    expect(schedulers.map((s) => s.key)).toContain(`monitor:${res.body.monitor.id}`);
  });

  it("rejects invalid URLs and intervals", async () => {
    const { agent } = await loggedInAgent();
    const res = await agent
      .post("/api/monitors")
      .send({ name: "Bad", url: "ftp://example.com", intervalSeconds: 7 })
      .expect(400);
    expect(res.body.details).toHaveProperty("url");
    expect(res.body.details).toHaveProperty("intervalSeconds");
  });

  it("lists only the current user's monitors", async () => {
    const alice = await loggedInAgent("alice@example.com");
    const bob = await loggedInAgent("bob@example.com");
    const created = await alice.agent.post("/api/monitors").send(validMonitor);

    const bobList = await bob.agent.get("/api/monitors").expect(200);
    expect(bobList.body.monitors).toHaveLength(0);
    await bob.agent.get(`/api/monitors/${created.body.monitor.id}`).expect(404);
    await bob.agent.delete(`/api/monitors/${created.body.monitor.id}`).expect(404);
  });

  it("pauses and resumes a monitor", async () => {
    const { agent } = await loggedInAgent();
    const { body } = await agent.post("/api/monitors").send(validMonitor);
    const key = `monitor:${body.monitor.id}`;

    await agent.patch(`/api/monitors/${body.monitor.id}`).send({ isPaused: true }).expect(200);
    expect((await checkQueue.getJobSchedulers()).map((s) => s.key)).not.toContain(key);

    await agent.patch(`/api/monitors/${body.monitor.id}`).send({ isPaused: false }).expect(200);
    expect((await checkQueue.getJobSchedulers()).map((s) => s.key)).toContain(key);
  });

  it("deletes a monitor", async () => {
    const { agent } = await loggedInAgent();
    const { body } = await agent.post("/api/monitors").send(validMonitor);
    await agent.delete(`/api/monitors/${body.monitor.id}`).expect(204);
    await agent.get(`/api/monitors/${body.monitor.id}`).expect(404);
  });
});

describe("public status page", () => {
  it("shows only monitors marked public", async () => {
    const { agent, user } = await loggedInAgent();
    await agent.post("/api/monitors").send({ ...validMonitor, name: "Public API", isPublic: true });
    await agent.post("/api/monitors").send({ ...validMonitor, name: "Secret admin" });

    const res = await request(app).get(`/api/status/${user.statusSlug}`).expect(200);
    expect(res.body.monitors.map((m: { name: string }) => m.name)).toEqual(["Public API"]);
    expect(res.body.overall).toBe("OPERATIONAL");
  });

  it("returns 404 for an unknown status page", async () => {
    await request(app).get("/api/status/does-not-exist").expect(404);
  });
});
