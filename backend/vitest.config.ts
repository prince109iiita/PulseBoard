import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    fileParallelism: false, // test files share one database, so run them one at a time
    globalSetup: ["./tests/globalSetup.ts"],
    setupFiles: ["./tests/setup.ts"],
    env: {
      NODE_ENV: "test",
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgresql://pulseboard:pulseboard@localhost:5432/pulseboard_test?schema=public",
      REDIS_URL: process.env.TEST_REDIS_URL ?? "redis://localhost:6379/1",
      JWT_SECRET: "test-secret-at-least-16-chars",
      ALLOW_PRIVATE_TARGETS: "true",
      FAILURE_THRESHOLD: "2",
      CHECK_TIMEOUT_MS: "1000",
    },
  },
});
