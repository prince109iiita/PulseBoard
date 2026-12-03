import http from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { createApp } from "../src/app";

export const app = createApp();

// A supertest "agent" remembers cookies, just like a browser does.
export async function loggedInAgent(email = "alice@example.com") {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send({ name: "Alice", email, password: "password123" });
  return { agent, user: res.body.user as { id: string; statusSlug: string } };
}

// A tiny fake website the worker tests can monitor. Change `state.status` to make it fail.
export async function startTargetServer() {
  const state = { status: 200 };
  const server = http.createServer((_req, res) => res.writeHead(state.status).end("ok"));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/`,
    state,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
