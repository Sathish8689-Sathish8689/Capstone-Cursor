# Deferred runtime / integration tests

## Status

Unit tests for `@task-management/domain` and API error-envelope helpers run without a database.

The following require a live PostgreSQL (and optionally SMTP/MinIO) and are **deferred** under Path-1 constraints:

| Area | Deferred coverage |
| --- | --- |
| Auth | Register/login/logout/session inactivity/CSRF/rate limits against DB |
| Password reset / email-change | Token lifecycle + ConsoleMailer/SMTP delivery |
| Categories / tasks | CRUD, version 409, nested replace, recurrence scopes, skip registry |
| Search / dashboard | SQL path with `pg_trgm` and aggregate queries |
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

**Validated:** 2026-11-29T17:48:07+05:30 native Windows PowerShell — `typecheck` OK, `build` OK, domain+api+web unit tests OK. `127.0.0.1:5432` closed.

## DB-backed route behavior without `DATABASE_URL`

Authenticated/DB routes return **503** with:

```json
{ "code": "DATABASE_UNAVAILABLE", "message": "..." }
```

`GET /api/health` continues to work and reports `"database":"not_configured"`.
