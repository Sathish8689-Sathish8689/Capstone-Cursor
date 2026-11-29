# Deferred runtime / integration tests

## Status

Unit tests for `@task-management/domain` and API error-envelope helpers run without a database.

SQLite is created automatically at API and worker startup (`node:sqlite`). The checks below still need a running API, worker, or browser and remain outside the unit-test script:

| Area | Deferred coverage |
| --- | --- |
| Auth | Register/login/logout/session inactivity/CSRF/rate limits against DB |
| Password reset / email-change | Token lifecycle + ConsoleMailer/SMTP delivery |
| Categories / tasks | CRUD, version 409, nested replace, recurrence scopes, skip registry |
| Search / dashboard | Application filter plus SQLite indexes; perf seed still deferred |
| Profile picture | Multipart upload to LocalStorageAdapter / MinIO |
| Notifications | List/mark-read + worker reminder/overdue jobs |
| SSE | Live stream, replay, `sync.full_refresh`, publisher fan-out |
| Worker | Materialize idempotency via `job_runs` |
| Compose | Full stack health behind proxy |

## Local unit tests (available now)

```powershell
npm test
npm run test -w @task-management/web
```

Runs:

1. `packages/domain` — overdue, recurrence skip, filter AND/OR, dashboard, activity taxonomy, password/version helpers (17)
2. `apps/api` — error envelope codes (`DATABASE_UNAVAILABLE`, `VERSION_CONFLICT`) (2)
3. `apps/web` — theme, calendar Monday-start helpers, task filter helpers (11)

**Validated:** 2026-11-29T17:48:07+05:30 native Windows PowerShell — `typecheck` OK, `build` OK, domain+api+web unit tests OK. That run predates the SQLite switch.

## Database startup

API and worker open `SQLITE_PATH` (default `.data/task-management.sqlite`), create the file when it is missing, and run migrations before serving. `GET /api/health` reports `"database":"configured"` after that startup succeeds.
