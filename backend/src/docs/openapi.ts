// OpenAPI (Swagger) description of the API, rendered as interactive docs at /api/docs.
const monitorBody = {
  type: "object",
  required: ["name", "url"],
  properties: {
    name: { type: "string", example: "My Website" },
    url: { type: "string", example: "https://example.com" },
    intervalSeconds: { type: "integer", enum: [30, 60, 300, 600], default: 60 },
    isPublic: { type: "boolean", default: false },
  },
};

const idParam = [{ name: "id", in: "path", required: true, schema: { type: "string" } }];

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "PulseBoard API",
    version: "1.0.0",
    description: "Uptime monitoring API. Authentication uses an httpOnly cookie set by /auth/login.",
  },
  servers: [{ url: "/api" }],
  tags: [{ name: "Auth" }, { name: "Monitors" }, { name: "Settings" }, { name: "Public" }],
  paths: {
    "/health": { get: { tags: ["Public"], summary: "Health of API, database and Redis", responses: { 200: { description: "Healthy" }, 503: { description: "A dependency is down" } } } },
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Create an account",
        requestBody: { content: { "application/json": { schema: { type: "object", properties: { name: { type: "string" }, email: { type: "string" }, password: { type: "string", minLength: 8 } } } } } },
        responses: { 201: { description: "Registered, auth cookie set" }, 409: { description: "Email already used" } },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in",
        requestBody: { content: { "application/json": { schema: { type: "object", properties: { email: { type: "string", example: "demo@pulseboard.dev" }, password: { type: "string", example: "password123" } } } } } },
        responses: { 200: { description: "Logged in, auth cookie set" }, 401: { description: "Invalid credentials" }, 429: { description: "Rate limited" } },
      },
    },
    "/auth/logout": { post: { tags: ["Auth"], summary: "Log out", responses: { 204: { description: "Cookie cleared" } } } },
    "/auth/me": { get: { tags: ["Auth"], summary: "Current user", responses: { 200: { description: "User" }, 401: { description: "Not logged in" } } } },
    "/monitors": {
      get: { tags: ["Monitors"], summary: "List monitors with 24h uptime", responses: { 200: { description: "Monitors" } } },
      post: { tags: ["Monitors"], summary: "Create a monitor", requestBody: { content: { "application/json": { schema: monitorBody } } }, responses: { 201: { description: "Created" }, 400: { description: "Validation error" } } },
    },
    "/monitors/{id}": {
      parameters: idParam,
      get: { tags: ["Monitors"], summary: "Get a monitor", responses: { 200: { description: "Monitor" }, 404: { description: "Not found" } } },
      patch: { tags: ["Monitors"], summary: "Update, pause or resume a monitor", requestBody: { content: { "application/json": { schema: { ...monitorBody, required: [], properties: { ...monitorBody.properties, isPaused: { type: "boolean" } } } } } }, responses: { 200: { description: "Updated" } } },
      delete: { tags: ["Monitors"], summary: "Delete a monitor", responses: { 204: { description: "Deleted" } } },
    },
    "/monitors/{id}/stats": { parameters: idParam, get: { tags: ["Monitors"], summary: "Uptime, response times and incidents", responses: { 200: { description: "Stats" } } } },
    "/monitors/{id}/check": { parameters: idParam, post: { tags: ["Monitors"], summary: "Queue an immediate check", responses: { 202: { description: "Queued" } } } },
    "/settings": {
      patch: { tags: ["Settings"], summary: "Update status page slug or alert webhook", requestBody: { content: { "application/json": { schema: { type: "object", properties: { statusSlug: { type: "string" }, alertWebhookUrl: { type: "string" } } } } } }, responses: { 200: { description: "Updated" }, 409: { description: "Slug taken" } } },
    },
    "/settings/test-alert": { post: { tags: ["Settings"], summary: "Send a test webhook alert", responses: { 200: { description: "Sent" }, 502: { description: "Webhook failed" } } } },
    "/status/{slug}": {
      parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
      get: { tags: ["Public"], summary: "Public status page data", responses: { 200: { description: "Status page" }, 404: { description: "Not found" } } },
    },
  },
};
