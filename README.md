# PulseBoard — Uptime Monitoring & Alerting Platform

PulseBoard watches your websites and APIs around the clock. A background worker checks every URL on a schedule, records response times, opens an **incident** when a site goes down, sends a **Discord/Slack alert**, pushes the change **live** to your dashboard, and publishes a **public status page** for your users, similar to UptimeRobot or Better Stack.

![Dashboard](docs/screenshots/02-dashboard.png)

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Router 7, Recharts, Socket.IO client |
| Backend API | Node.js 22, Express 5, TypeScript, Zod validation, JWT in httpOnly cookies, Helmet, Swagger/OpenAPI |
| Background jobs | BullMQ job queue + repeatable job schedulers, separate worker service |
| Data | PostgreSQL 16 + Prisma ORM (migrations, transactions, indexes), Redis 7 |
| Real-time | Socket.IO + Redis Pub/Sub (works across many API instances) |
| Observability | Prometheus metrics, pre-built Grafana dashboard, structured JSON logs (Pino), health checks |
| DevOps | Docker multi-stage builds, Docker Compose (7 services), Nginx reverse proxy, GitHub Actions CI/CD → GitHub Container Registry |
| Testing | Vitest, Supertest, React Testing Library (27 tests) |

## Features

- **Accounts**: register/login with bcrypt-hashed passwords and a JWT stored in an httpOnly cookie; login is rate limited through Redis.
- **Monitors**: add a URL and a check interval (30s, 1m, 5m or 10m); pause, resume, delete, or make public/private.
- **Scheduled checks**: every monitor gets a BullMQ job scheduler, and a separate worker process performs the HTTP checks concurrently.
- **False-alarm protection**: a site is marked DOWN only after **2 failed checks in a row** (configurable).
- **Incidents**: opened automatically when a site goes down and resolved automatically when it recovers, with the downtime duration recorded.
- **Alerts**: Discord/Slack webhook messages on DOWN and on recovery, plus a "send test alert" button.
- **Live dashboard**: status changes appear instantly over WebSockets, with toast notifications and no page refresh.
- **Analytics**: 24h and 7-day uptime %, average response time, a response-time chart, and incident history.
- **Public status page**: `/status/<your-slug>` with uptime bars and recent incidents.
- **Security**: SSRF protection (refuses to check private/internal IPs), Zod validation on every input, Helmet headers, per-user data isolation, non-root Docker containers.
- **Data retention**: a nightly maintenance job deletes check results older than 7 days.
- **Observability**: `/metrics` on the API and worker, scraped by Prometheus and shown in Grafana.

## Architecture

```
                         ┌──────────────────────────────────────────┐
  Browser ──► Nginx ─────┤ /        → React app (static files)      │
     ▲        (web)      │ /api     → API                           │
     │                   │ /socket.io → API (WebSocket upgrade)     │
     │                   └──────────────────────────────────────────┘
     │ live events                    │
     │                                ▼
     └──────── Socket.IO ◄──── API (Express) ────► PostgreSQL
                                 │   ▲   │
                    schedules    │   │   │ reads/writes
                    jobs         ▼   │   ▼
                              Redis ─┘ (BullMQ queue, rate limits, Pub/Sub)
                                 │   ▲
                   takes jobs    ▼   │ publishes "monitor-events"
                               Worker ──► HTTP checks to your sites
                                 │         └─► Discord/Slack webhook alerts
                                 ▼
                      Prometheus scrapes /metrics ──► Grafana dashboard
```

### How one check flows through the system

1. When you create a monitor, the **API** saves it to PostgreSQL and registers a **BullMQ job scheduler** in Redis ("run a check for monitor X every 60s").
2. Each time it fires, BullMQ puts a job on the `monitor-checks` queue. A **worker** picks it up (up to 10 at once).
3. The worker checks that the URL isn't an internal address (SSRF guard), sends the HTTP request with a timeout, and measures the response time.
4. In one **database transaction** it saves the check, updates the monitor's status, and opens or resolves an **incident** if the status changed.
5. If the site went down or recovered, it posts a **webhook alert**.
6. It **publishes** an event on Redis Pub/Sub. Every API instance is subscribed and forwards the event to the owner's browser over **Socket.IO**, and the dashboard updates instantly.
7. Prometheus counters and histograms are updated, so Grafana shows checks per minute and latency.

## Quick start (Docker, recommended)

You need Docker Desktop (or Docker Engine with the Compose plugin).

```bash
docker compose up --build -d
```

```bash
docker compose exec api node dist/scripts/seed.js
```

| Service | URL |
| --- | --- |
| App | http://localhost:8080 (demo login: `demo@pulseboard.dev` / `password123`) |
| Public status page | http://localhost:8080/status/acme |
| API docs (Swagger) | http://localhost:8080/api/docs |
| Grafana | http://localhost:3000 (admin / admin), dashboard "PulseBoard Overview" |
| Prometheus | http://localhost:9090 |

Stop everything with `docker compose down` (add `-v` to also delete the data).

## Local development (without Docker for the app)

Start only PostgreSQL and Redis in Docker:

```bash
docker compose up -d postgres redis
```

Then set up the backend (`.env.example` already points at these containers):

```bash
cd backend && cp .env.example .env && npm install && npx prisma migrate dev && npm run db:seed
```

To run the backend tests locally, also create the test database once:

```bash
docker compose exec postgres createdb -U pulseboard pulseboard_test
```

Run each of these in its own terminal:

```bash
cd backend && npm run dev
```

```bash
cd backend && npm run dev:worker
```

```bash
cd frontend && npm install && npm run dev
```

Open http://localhost:5173. Vite forwards `/api` and `/socket.io` to the API on port 4000.

## Tests

The backend tests need PostgreSQL and Redis. They use a separate `pulseboard_test` database and Redis DB 1, so they never touch your dev data.

```bash
cd backend && npm test
```

```bash
cd frontend && npm test
```

What's covered: registration/login/logout, validation errors, rate limiting, per-user data isolation, monitor scheduling/pausing, the public status page, real HTTP checks against a local test server, the full **down → incident → recovery** cycle, false-alarm protection, and SSRF IP detection.

## CI/CD (GitHub Actions)

`.github/workflows/ci.yml` runs on every push and pull request:

1. **Backend**: spins up PostgreSQL + Redis service containers, then typecheck → tests → build.
2. **Frontend**: typecheck → tests → production build.
3. **Compose**: validates `docker-compose.yml`.
4. **Publish** (only on `main`, after all checks pass): builds both Docker images and pushes them to **GitHub Container Registry** as `ghcr.io/<owner>/pulseboard-api` and `pulseboard-web`, tagged `latest` and with the commit SHA. It uses layer caching for speed.

## Project structure

```
pulseboard/
├── backend/
│   ├── prisma/schema.prisma        # database models: User, Monitor, Check, Incident
│   ├── prisma/migrations/          # SQL generated from the schema
│   ├── src/
│   │   ├── app.ts                  # Express app: middleware, routes, /metrics, /api/health
│   │   ├── server.ts               # starts HTTP + Socket.IO, graceful shutdown
│   │   ├── config/env.ts           # validates environment variables with Zod
│   │   ├── lib/                    # prisma, redis, queue, logger, alerts, metrics, SSRF guard
│   │   ├── middleware/             # auth (JWT cookie), Redis rate limiter, error handler
│   │   ├── modules/                # auth, monitors, settings, public status page
│   │   ├── realtime/socket.ts      # Socket.IO + Redis Pub/Sub bridge
│   │   ├── worker/                 # BullMQ worker, HTTP checker, incident logic, metrics
│   │   ├── docs/openapi.ts         # Swagger spec
│   │   └── scripts/seed.ts         # demo data with 24h of history
│   ├── tests/                      # Vitest + Supertest
│   └── Dockerfile                  # multi-stage, non-root; used for both API and worker
├── frontend/
│   ├── src/
│   │   ├── api/                    # fetch wrapper + TypeScript types
│   │   ├── hooks/                  # TanStack Query hooks, live WebSocket updates
│   │   ├── components/             # charts, badges, forms, layout
│   │   └── pages/                  # Dashboard, MonitorDetail, Settings, StatusPage, Auth
│   ├── nginx.conf                  # SPA + API/WebSocket reverse proxy
│   └── Dockerfile                  # build with Node, serve with Nginx
├── infra/
│   ├── prometheus/prometheus.yml   # scrape targets
│   └── grafana/                    # auto-provisioned datasource + dashboard
├── docker-compose.yml              # postgres, redis, api, worker, web, prometheus, grafana
└── .github/workflows/ci.yml        # CI/CD pipeline
```

## Environment variables (backend)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | (required) | PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6379` | Redis for queue, rate limits, Pub/Sub |
| `JWT_SECRET` | (required, 16+ chars) | Signs login tokens |
| `CORS_ORIGIN` | `http://localhost:5173` | Frontend origin allowed to call the API |
| `COOKIE_SECURE` | `false` | Set `true` when served over HTTPS |
| `ALLOW_PRIVATE_TARGETS` | `false` | Allow checking localhost/private IPs (dev only) |
| `FAILURE_THRESHOLD` | `2` | Failed checks in a row before a monitor is DOWN |
| `CHECK_TIMEOUT_MS` | `10000` | HTTP check timeout |
| `WORKER_CONCURRENCY` | `10` | Checks a worker runs in parallel |
| `CHECK_RETENTION_DAYS` | `7` | How long check history is kept |

## Screenshots

| | |
| --- | --- |
| ![Monitor detail](docs/screenshots/04-monitor-detail.png) | ![Live outage alert](docs/screenshots/05-live-outage.png) |
| ![Public status page](docs/screenshots/08-public-status-page.png) | ![Swagger API docs](docs/screenshots/09-api-docs.png) |

## Resume bullet points

- Built **PulseBoard**, a full-stack uptime monitoring platform (React, TypeScript, Node.js/Express, PostgreSQL, Redis), that checks websites on schedules from 30s to 10min, tracks uptime and latency, and manages incidents automatically.
- Designed a **distributed job-processing pipeline** with BullMQ and a separate worker service, using Redis Pub/Sub + Socket.IO to push status changes to the dashboard in real time across multiple API instances.
- Reduced false alerts with **consecutive-failure detection**, and delivered Discord/Slack **webhook alerts** on outages and recoveries.
- Hardened the API with **SSRF protection**, Redis-based **rate limiting**, Zod validation, and JWT auth in httpOnly cookies.
- Containerized 7 services with **Docker Compose** and multi-stage builds, added **Prometheus + Grafana** observability, and set up **GitHub Actions CI/CD** that tests and publishes images to GHCR.
