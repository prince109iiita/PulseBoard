import request from "supertest";
import { describe, expect, it } from "vitest";
import { app, loggedInAgent } from "./helpers";

describe("auth", () => {
  it("registers a user and sets an httpOnly auth cookie", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Alice", email: "Alice@Example.com", password: "password123" });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe("alice@example.com");
    expect(res.body.user).not.toHaveProperty("passwordHash");
    expect(res.headers["set-cookie"][0]).toMatch(/pb_token=.+HttpOnly/);
  });

  it("rejects a duplicate email", async () => {
    await loggedInAgent("bob@example.com");
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Bob", email: "bob@example.com", password: "password123" });
    expect(res.status).toBe(409);
  });

  it("validates input", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "", email: "nope", password: "123" });
    expect(res.status).toBe(400);
    expect(res.body.details).toHaveProperty("email");
    expect(res.body.details).toHaveProperty("password");
  });

  it("logs in, reads /me with the cookie, and logs out", async () => {
    await loggedInAgent("carol@example.com");
    const agent = request.agent(app);

    const wrong = await agent.post("/api/auth/login").send({ email: "carol@example.com", password: "wrong-password" });
    expect(wrong.status).toBe(401);

    await agent.post("/api/auth/login").send({ email: "carol@example.com", password: "password123" }).expect(200);
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.user.email).toBe("carol@example.com");

    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });

  it("rate limits repeated login attempts", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await request(app).post("/api/auth/login").send({ email: "x@example.com", password: "nope" });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});
