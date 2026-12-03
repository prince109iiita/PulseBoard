import { execSync } from "node:child_process";

// Runs once before all tests: bring the test database schema up to date.
export default function setup() {
  execSync("npx prisma migrate deploy", {
    stdio: "ignore",
    env: {
      ...process.env,
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgresql://pulseboard:pulseboard@localhost:5432/pulseboard_test?schema=public",
    },
  });
}
