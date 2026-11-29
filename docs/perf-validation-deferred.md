# Performance validation deferred (WU-22)

## Scope (from architecture §8.3 / NFR-05/06/08)

| Check | Target |
| --- | --- |
| Task list / search with ~1,000 tasks | p95 ≤ 2 s |
| Task save (nested write) | p95 ≤ 2 s |
| SSE sync after mutation | ≤ 5 s to other client |

## Why deferred

Path-1 constraints for this implementation pass:

- No PostgreSQL runtime available (no Docker/WSL/system install)
- No Compose stack for multi-client SSE harness
- No load-generation environment wired

## Artifacts already in place for later runs

- `pg_trgm` + schema indexes (WU-02 migration)
- Domain filter/sort helpers with unit tests
- SSE outbox + publisher (≤1 s poll) and `Last-Event-ID` replay
- Worker 15 s tick (DR-16)

## When Postgres is available

Suggested PowerShell sequence:

```powershell
$env:DATABASE_URL = "postgresql://taskapp:change-me-postgres@127.0.0.1:5432/task_management"
npm run migration:run
# Seed ~1000 tasks for a test user, then measure list/search/save and SSE lag.
```

Record results in Step 7 `07-verify-report.md`. Until then, WU-22 is **deferred** (documentation only).
