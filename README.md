# Task Management Application

Agentic SDLC Capstone — React/Vite SPA, NestJS API + worker, PostgreSQL, MinIO, Docker Compose.

Approved baselines (do not rewrite without explicit approval): `requirements.md`, `architecture.md`, `design-review.md`, `impl-plan.md`.

## Prerequisites

| Tool | Notes |
| --- | --- |
| Node.js ≥ 20 | Local builds, unit tests, health checks |
| npm ≥ 10 | Workspaces |
| Docker Desktop / Compose | Full stack — optional; deferred under Path-1 |
| PostgreSQL 16 | Required for migrations and DB-backed API/worker routes |

## Secrets

1. Copy `.env.example` → `.env` and replace placeholder secrets.
2. `.env`, `*.pem`, `*.key`, and `secrets/` are gitignored — never commit them.

## Local (without Compose / without Postgres)

```powershell
npm install
npm run typecheck
npm run build
npm test
npm run start:api
# other terminal:
curl http://localhost:3000/api/health
```

Health response includes `"database":"not_configured"` when `DATABASE_URL` is unset.

DB-backed routes return **503** `{ "code": "DATABASE_UNAVAILABLE" }` until `DATABASE_URL` is set.

SPA: `npm run start:web` (Vite proxies `/api` and `/sse` to the API).

Worker: `npm run start:worker` (15s tick; console-only when no DB).

## Packages

| Package | Role |
| --- | --- |
| `packages/database` | TypeORM entities + migrations (WU-02) |
| `packages/domain` | Pure helpers: overdue cutoff, recurrence/skip, filters, dashboard, activity taxonomy |
| `apps/api` | NestJS N-layered API (WU-03–15) |
| `apps/worker` | Materialize + reminder/overdue jobs (WU-09, WU-14) |
| `apps/web` | Vite SPA (WU-16+ not in this pass) |

## Deferred runtimes (Path-1)

| Concern | Status | Doc |
| --- | --- | --- |
| PostgreSQL migrate/run | Deferred (no local Postgres) | this README + WU-02 notes |
| SMTP | ConsoleMailer only | `docs/deferred-runtime-tests.md` |
| MinIO | `LocalStorageAdapter` → `.data/uploads` | `docs/deferred-runtime-tests.md` |
| SSE live harness | Code present; live multi-client deferred | `docs/deferred-runtime-tests.md` |
| Perf 1k tasks (WU-22) | Deferred | `docs/perf-validation-deferred.md` |
| Prod encryption (WU-23) | Checklist authored | `docs/deploy-encryption-checklist.md` |

## WU-02 — Schema / TypeORM

Shared package: `packages/database`. `synchronize` is **off**; use migrations when Postgres is available:

```powershell
$env:DATABASE_URL = "postgresql://taskapp:change-me-postgres@127.0.0.1:5432/task_management"
npm run build:database
npm run migration:run
```

## Docker Compose

```bash
cp .env.example .env
docker compose up --build -d
curl http://localhost/api/health
```

| Route | Target |
| --- | --- |
| `/` | web (SPA) |
| `/api/*` | api |
| `/sse` | api (SSE, outside `/api` prefix) |
| Mailpit UI | `http://localhost:8025` |
| MinIO | `9000` / `9001` |

Compose validation may be deferred independently.

## Work unit status

| Unit | Status |
| --- | --- |
| WU-01 Compose + monorepo scaffold | Conditionally approved (local OK; Compose deferred) |
| WU-02 Schema/migrations + TypeORM wiring | **Conditionally approved** (migrate deferred — no Postgres) |
| WU-03 Auth / sessions / CSRF / rate limits | Implemented (integration deferred) |
| WU-04 Password reset / email-change + ConsoleMailer | Implemented (SMTP deferred) |
| WU-05 Categories CRUD | Implemented |
| WU-06 Tasks CRUD + actions + version | Implemented |
| WU-07 Subtasks / checklists nested replace | Implemented |
| WU-08 Reminders ≤5 + reschedule messaging | Implemented |
| WU-09 Recurrence scopes + skip + worker materialize | Implemented |
| WU-10 Search / filter / sort / archive query | Implemented |
| WU-11 Dashboard GET | Implemented |
| WU-12 Preferences versioned PUT | Implemented |
| WU-13 Profile / picture / account delete | Implemented (MinIO deferred → local disk) |
| WU-14 Notifications + reminder/overdue jobs | Implemented |
| WU-15 SSE publisher + replay + full_refresh | Implemented (live harness deferred) |
| WU-16 SPA shell (theme, SSE client, network, session, 409) | Implemented (live SSE E2E deferred) |
| WU-17 SPA auth / profile / preferences | Implemented (UI E2E deferred) |
| WU-18 SPA list + archive | Implemented (UI E2E deferred) |
| WU-19 SPA calendar + dashboard | Implemented (UI E2E deferred) |
| WU-20 SPA task detail | Implemented (UI E2E deferred) |
| WU-21 WCAG / responsive checklist | Checklist at `apps/web/A11Y_CHECKLIST.md` (manual audit deferred) |
| WU-22 Perf validation | Deferred — `docs/perf-validation-deferred.md` |
| WU-23 Deploy encryption checklist | Done — `docs/deploy-encryption-checklist.md` |
| Step 5 overall | **Conditionally approved** (2026-11-29) — see `implementation-report.md` + deferred docs |
| Step 6 Review | **Not started** (await explicit human go-ahead) |
