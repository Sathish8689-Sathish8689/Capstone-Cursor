# Task Management Application — Step 5 Implementation Report

| Field | Value |
| --- | --- |
| Project | Task Management Application |
| SDLC phase | Step 5 — Implementation |
| Report date | 2026-11-29 |
| Step 5 status | **Finalized for commit/push readiness** (awaiting explicit human commit + push) |
| Shell | Native Windows PowerShell 5.1 (Docker / WSL not invoked) |
| Baselines | `01-requirements.md` preserved. `02-architecture.md`, `03-design-review.md`, and `04-impl-plan.md` updated 2026-11-29 for AD-16 with change history |
| Next phase | Step 6 — Review — **not started** (awaits explicit human go-ahead) |

This report consolidates WU-01–WU-23 status, SQLite architecture (AD-16), post-implementation fixes, local and live validation (including `LIVE_PASS`), deferred tests, git hygiene, and requirements / AC traceability under Path-1 constraints (no Docker, WSL, or additional system-level installations).

---

## 1. Executive summary

| Verdict | Detail |
| --- | --- |
| Step 5 authoring | **Complete under Path-1 constraints** for WU-01–WU-23 |
| Persistence | **AD-16** — built-in `node:sqlite` via TypeORM `better-sqlite3` driver contract + custom `NodeSqliteDatabase` (`packages/database/src/node-sqlite-driver.ts`). Shared file `.data/task-management.sqlite` |
| Conditional approvals | WU-01 (Compose deferred). WU-02 startup migration applied on the SQLite file |
| Feasible local gates | `typecheck`, `build`, unit tests — **passed** (re-run 2026-11-29T21:51+05:30): **39** unit tests (21 domain + 2 API + 16 web) |
| Runtime | API `:3000`, SPA `:5173`, worker 15 s tick — all observed healthy on the shared SQLite file after final fixes |
| Live recurrence delete | **`LIVE_PASS`** — Vite proxy → API → SQLite → worker (see §4.5) |
| Step 6 | **Stopped** — not opened |

Startup creates the SQLite database and runs migrations. `GET /api/health` reports `"database":"configured"` when startup succeeds.

---

## 2. SQLite architecture changes (AD-16)

| Topic | Implementation |
| --- | --- |
| Decision | Human-approved replacement of PostgreSQL with SQLite using Node.js built-in `node:sqlite` (architecture §18 / AD-16) |
| Driver | TypeORM `type: 'better-sqlite3'` with custom driver class over `DatabaseSync` — **no** native `better-sqlite3` / `sqlite3` npm addon |
| Path resolution | `resolveSqliteDatabasePath` (`packages/database/src/sqlite-path.ts`): default repo `.data/task-management.sqlite`; honors `SQLITE_PATH` / `sqlite:` `DATABASE_URL`; **ignores** legacy paths under `apps/**/.data` so API and worker cannot diverge onto stale files |
| Schema | `InitialSchema1732896000000` applied at Nest API/worker DataSource startup |
| Jobs ledger | Worker writes `job_runs` / materialize / reminder / overdue against the same file |
| Compose | `docker-compose.yml` retained for optional later stack; **not** the approved local Path-1 runtime |

Approved baseline docs updated with change history: `02-architecture.md`, `03-design-review.md`, `04-impl-plan.md`. `01-requirements.md` was not rewritten.

---

## 3. Work unit status (WU-01–WU-23)

| ID | Work unit | Status | Evidence (primary) | Done-when notes |
| --- | --- | --- | --- | --- |
| WU-00 | Plan on disk | Approved baseline | `04-impl-plan.md` | Present |
| WU-01 | Compose + monorepo scaffold | **Conditionally approved** | `apps/*`, `docker-compose.yml`, `docker/`, root `package.json` | Local Node OK; Compose stack validation deferred |
| WU-02 | Schema / migrations / TypeORM | Implemented for SQLite | `packages/database/**`, Nest `DatabaseModule` | Startup migration applied `InitialSchema1732896000000` on `.data/task-management.sqlite` |
| WU-03 | Auth, sessions, CSRF, rate limits, activity | Implemented | `apps/api/src/auth/**` (activity bump in `SessionGuard` + `session-activity.ts`; Step 6 CR-01 fix) | Live login verified after API restart (smoke account); activity refresh unit-tested |
| WU-04 | Password reset + email-change | Implemented | `apps/api/src/auth/**`, `apps/api/src/mail/**` | ConsoleMailer; SMTP verification deferred |
| WU-05 | Categories CRUD + uniqueness | Implemented | `apps/api/src/categories/**` | API integration suite deferred |
| WU-06 | Tasks CRUD + versioned actions | Implemented | `apps/api/src/tasks/**` | Live create / scoped delete exercised |
| WU-07 | Subtasks / checklists / reorder | Implemented | Nested replace in tasks module | API integration tests deferred |
| WU-08 | Reminders + reschedule messaging | Implemented | Tasks / reminder DTOs + domain offsets + SPA notifications | Reminder delivery observed earlier; unread badge sync fixed |
| WU-09 | Recurrence scopes + skip + materialize | Implemented | Domain plan/helpers; worker `materialize.job.ts`; SPA delete buttons | Domain units + **LIVE_PASS** this-and-future delete |
| WU-10 | Search / filter / sort / archive | Implemented | Tasks query service + domain filter helpers | Full SQL harness deferred |
| WU-11 | Dashboard aggregates | Implemented | `apps/api/src/dashboard/**`, domain aggregates | Aggregate SQL harness deferred |
| WU-12 | Preferences + appearance API | Implemented | `apps/api/src/preferences/**` | Versioned PUT; live suite deferred |
| WU-13 | Profile, picture, account delete | Implemented | `apps/api/src/profile/**`, `storage/local-storage.adapter.ts` | Local disk under `.data/uploads`; MinIO deferred |
| WU-14 | Notifications + reminder/overdue jobs | Implemented | API + worker + SPA `NotificationsPage` / badge | Mark-read + unread count sync validated in session |
| WU-15 | SSE publisher + replay + full_refresh | Implemented | `apps/api/src/sse/**` | Live multi-client harness deferred |
| WU-16 | SPA shell | Implemented | `apps/web/src/context/**`, `sse/`, `components/Shell*` | Live SSE E2E deferred |
| WU-17 | SPA auth / profile / preferences | Implemented | Auth/profile/preferences pages | UI E2E deferred |
| WU-18 | SPA list + archive | Implemented | `TaskListPage.tsx` (+ archive routes) | UI E2E deferred |
| WU-19 | SPA calendar + dashboard | Implemented | `CalendarPage.tsx`, `DashboardPage.tsx` | UI E2E deferred |
| WU-20 | SPA task detail | Implemented | `TaskDetailPage.tsx` | Explicit recurring delete actions added |
| WU-21 | WCAG 2.2 AA + ≥320px | Checklist authored | `apps/web/A11Y_CHECKLIST.md` | Manual audit / axe deferred |
| WU-22 | Perf (1k tasks; p95 ≤2 s; sync ≤5 s) | **Deferred** | `docs/perf-validation-deferred.md` | Requires runtime + dataset |
| WU-23 | Prod encryption checklist | Done | `docs/deploy-encryption-checklist.md` | Docs complete (DR-19 / NFR-01) |

---

## 4. Implementation evidence (source layout)

### 4.1 Packages

| Package | Role |
| --- | --- |
| `@task-management/database` | Entities, `InitialSchema`, `sqlite-path`, `node-sqlite-driver`, DataSource CLI |
| `@task-management/domain` | Overdue / recurrence (incl. `planThisAndFutureDelete`, `toCivilDateString`) / filter / dashboard / activity / password / version + unit tests |

### 4.2 API (`apps/api`)

| Area | Paths |
| --- | --- |
| Health / DB wiring | `src/health/**`, `src/database/**` |
| Auth / CSRF / sessions | `src/auth/**` |
| Mail / storage ports | `src/mail/**`, `src/storage/**` |
| Categories / tasks / dashboard | `src/categories/**`, `src/tasks/**`, `src/dashboard/**` |
| Preferences / profile / notifications | `src/preferences/**`, `src/profile/**`, `src/notifications/**` |
| SSE | `src/sse/**` |
| Cross-cutting | `src/common/**` (errors, DB guard, activity middleware) |

### 4.3 Worker (`apps/worker`)

Job tick (15 s), recurrence materialize (truncated series end + civil-date normalization), reminder-due, overdue, `job_runs` under `apps/worker/src/jobs/**`.

### 4.4 Web (`apps/web`)

| Concern | Paths |
| --- | --- |
| Shell / theme / SSE / unread badge | `src/context/**`, `src/sse/**`, `src/components/**`, `src/lib/theme.ts` |
| Notifications SPA | `src/pages/NotificationsPage.tsx`, `src/api/notifications.ts`, `src/lib/notifications.ts` |
| API client | `src/api/**` |
| Task detail (recurring delete) | `src/pages/TaskDetailPage.tsx` — **Delete this occurrence** / **Delete this and future** |
| A11y checklist | `A11Y_CHECKLIST.md` |

### 4.5 Ops / deferral docs

| Doc | Purpose |
| --- | --- |
| `docs/deferred-runtime-tests.md` | Deferred integration / runtime matrix |
| `docs/perf-validation-deferred.md` | WU-22 |
| `docs/deploy-encryption-checklist.md` | WU-23 |
| `README.md` | Local Path-1 + WU status |
| `.env.example` | Non-secret env template (committed example only) |

---

## 5. Completed fixes (post-baseline implementation)

| Fix | Problem | Resolution |
| --- | --- | --- |
| Shared SQLite path | Worker could bind `apps/api/.data/...` while API used repo `.data/` | `resolveSqliteDatabasePath` ignores `apps/**/.data`; start worker with `SQLITE_PATH` / `DATABASE_URL` unset |
| Notifications UX | Reminder rows delivered; SPA lacked list/badge | Notifications page + Shell unread from shared Sync context |
| Unread badge stale | Mark-read / SSE races left badge wrong | Shared unread count + regression tests (`notifications.test.ts`) |
| FR-41 this-and-future edit | Future (incl. previously modified) rows did not receive scalar edits | `splitSeries` + `resolveThisAndFutureDueIdentity` apply fields to all future keep due identity |
| FR-24/41 this-and-future delete | Only selected occurrence removed; Dec 1–2 remained / rematerialized | `planThisAndFutureDelete` skips + truncate earlier `recurrence_end_date`; multi-row delete; worker uses earliest series end |
| Login Internal Server Error | Nest watch left corrupt `apps/api/dist` (`MODULE_NOT_FOUND`); port 3000 down while SPA proxied | Clean API restart; health + login restored; DB not reset |
| Delete scope UX | Dropdown below Delete + Edit scope also said “This and future” → SPA often sent `deleteScope: "this"` | Explicit buttons bind scope to the click |
| Civil date hardening | TypeORM/SQLite date values could break string compares | Domain `toCivilDateString`; API/worker normalize before plan/materialize |

---

## 6. Validation results

### 6.1 Feasible local gates (executed)

| Check | Command | Result | When |
| --- | --- | --- | --- |
| Domain tests | `npm test -w @task-management/domain` | **21 pass** | 2026-11-29T21:51+05:30 |
| API unit tests | `npm test -w @task-management/api` | **2 pass** | 2026-11-29T21:51+05:30 |
| Web unit tests | `npm run test -w @task-management/web` | **16 pass** | 2026-11-29T21:51+05:30 |
| **Total unit** | | **39 pass** | |
| API health | `GET /api/health` | `{"status":"ok","service":"api","database":"configured"}` | 2026-11-29T21:51+05:30 |
| SPA | `GET http://localhost:5173/` | HTTP 200 | 2026-11-29T21:51+05:30 |

### 6.2 Unit test coverage (available now)

| Suite | Focus | Count |
| --- | --- | --- |
| `packages/domain` | Password; version; activity; overdue; recurrence skip / this-and-future edit+delete / Date civil normalize; filter; dashboard | 21 |
| `apps/api` | Error envelope codes (`DATABASE_UNAVAILABLE`, `VERSION_CONFLICT`) | 2 |
| `apps/web` | Theme; calendar Monday-start; task filters; notification unread helpers | 16 |
| **Total** | | **39** |

### 6.3 Manual / live runtime validation

| Scenario | Result |
| --- | --- |
| Auth login (smoke) after API recovery | `POST /api/auth/login` → 201; `GET /api/auth/me` → 200 |
| SPA sign-in route | `http://localhost:5173/sign-in` → 200 (proxy to healthy API) |
| Worker materialize on shared DB | Series occurrences created (e.g. Nov 30–Dec 2) logged by `MaterializeJob` |
| Reminder → notification + unread badge | Manual mark-read sync validated in session |
| FR-41 this-and-future edit | Future rows including previously modified occurrences receive edits |
| This-and-future delete (API direct) | After delete: only earlier occurrence remains with truncated end; worker does not rematerialize |

### 6.4 LIVE_PASS evidence (this-and-future delete)

Executed 2026-11-29T21:46–21:47+05:30 against **running** Vite proxy (`:5173`), API (`:3000`), worker, and `.data/task-management.sqlite` (no DB reset):

| Step | Observation |
| --- | --- |
| Create | Title `UI Scope Delete Live`, daily, due `2026-11-29`, end `2026-12-02`, series `2f5dc54f-0ae3-4301-a4a6-69d5cf896390` |
| Materialize | Worker produced dues `2026-11-29,2026-11-30,2026-12-01,2026-12-02` |
| Delete | `DELETE /api/tasks/{nov30}` via proxy with body `{"version":1,"deleteScope":"this_and_future"}` → **204** |
| After delete | Only `due=2026-11-29 end=2026-11-29` |
| After worker tick (~20 s) | Still only `2026-11-29` / `end=2026-11-29` |
| Verdict | **`LIVE_PASS`** |

### 6.5 Not executed / remaining verification limitations

| Check | Limitation |
| --- | --- |
| Separate `migration:run` CLI | Not used; startup apply is the Path-1 path |
| Full Auth matrix | 30 min inactivity, CSRF matrix, rate limits not fully scripted |
| SMTP / Mailpit | ConsoleMailer only |
| MinIO | Local disk adapter only |
| Docker Compose up / proxy health | Docker not invoked |
| Browser E2E / full WCAG audit | Manual axe / screen reader / 320px & 200% zoom deferred |
| WU-22 perf | 1k-task p95 / sync ≤5 s harness deferred |
| Multi-client SSE harness | `Last-Event-ID` / `sync.full_refresh` fan-out deferred |
| Human UI retest of explicit delete buttons | Code + API `LIVE_PASS` done; final click-through on gmail account leftovers is optional human confirm |
| Leftover Dec 1/2 from earlier failed manual deletes | Preserved per “do not wipe DB”; re-delete with **Delete this and future** if still present |

---

## 7. Deferred tests and runtime

Full matrix: `docs/deferred-runtime-tests.md`.

| Area | Deferred coverage |
| --- | --- |
| Migrations | Separate `migration:show` / `migration:run` CLI (startup apply already recorded) |
| Auth | Full inactivity / CSRF / rate-limit suite |
| Mail | Token lifecycle; SMTP delivery |
| Domain APIs | Broader automated CRUD/version/nested/reminder suites beyond session spot-checks |
| Query / dashboard | Full SQL harness against large fixtures |
| Profile media | Multipart → MinIO |
| SSE | Live multi-client stream + replay |
| SPA E2E | Full UI flows (Playwright/Cypress not in Path-1 scope) |
| A11y | Manual axe / screen reader / zoom sign-off |
| Perf | 1,000 tasks; list/search/save p95 ≤2 s; sync ≤5 s |
| Compose | Proxy `/`, `/api`, `/sse`; minio/mail health |

---

## 8. Blockers and human decisions

| ID | Blocker / decision | Impact | Suggested unblock (human) |
| --- | --- | --- | --- |
| B-01 | Closed 2026-11-29 | PostgreSQL → `node:sqlite` AD-16 | No separate database install |
| B-06 | Closed for Step 5 close-out | Worker restarted and materializing on shared `.data` file | Keep `SQLITE_PATH` / `DATABASE_URL` unset for local starts |
| B-02 | SMTP not verified | Blocks WU-04 “SMTP path verified” done-when | Provide SMTP or keep ConsoleMailer until Compose Mailpit |
| B-03 | MinIO not running | Blocks production-like object storage tests | Compose MinIO later; local disk acceptable Path-1 |
| B-04 | Compose not validated | Blocks full “stack healthy” for WU-01 | Authorize Docker Desktop later |
| B-05 | Step 6 not authorized | Review / `06-review.md` not started | Explicit human `/sdlc-06-review` (or equivalent) |
| B-07 | Commit/push gated | Step 5 tree ready but not committed | Explicit human request to commit, then separately to push |

---

## 9. Requirements / AC / NFR traceability

Mapping derived from approved `04-impl-plan.md` §6 / §8. **Implementation** = code/docs present under Path-1. **Verified** = exercised by feasible local tests, live spot-checks, or deferred.

### 9.1 Acceptance criteria

| AC | Primary FR/NFR/BR | WUs | Implementation | Verification |
| --- | --- | --- | --- | --- |
| AC-01 | FR-22/24/25, BR-01 | WU-06, WU-18, WU-20 | Yes | Partial live CRUD; UI E2E deferred |
| AC-02 | FR-21/22/26, BR-03 | WU-06, WU-18 | Yes | Deferred full suite |
| AC-03 | FR-29–34 | WU-07, WU-20 | Yes | Partial unit; UI E2E deferred |
| AC-04 | FR-35/37/39–41, BR-19/20 | WU-08/09/14/20 | Yes | Domain units + **LIVE_PASS** this-and-future delete; reminder/notification spot-checks |
| AC-05 | FR-43–46, BR-14/15 | WU-10, WU-18 | Yes | Domain filter unit OK; SQL deferred |
| AC-06 | FR-42/47, BR-24 | WU-18, WU-19 | Yes | Calendar helper unit OK; UI E2E deferred |
| AC-07 | FR-28/49, BR-04/23 | WU-11, WU-19 | Yes | Domain dashboard unit OK; SQL deferred |
| AC-08 | FR-50–52, BR-01 | WU-06, WU-18 | Yes | Deferred |
| AC-09 | FR-05, FR-08–10 | WU-12/13/17 | Yes | Deferred |
| AC-10 | FR-53–57, BR-21 | WU-14, WU-16–20 | Yes | Notifications SPA + badge spot-check; broader E2E deferred |
| AC-11 | FR-02/58/61, NFR-01/03/06/08 | WU-03/15/21/22 | Partial (SSE code; perf/TLS Compose deferred) | Deferred |
| AC-12 | FR-13, BR-11 | WU-12, WU-17 | Yes | Deferred |
| AC-13 | FR-16, NFR-07 | WU-16, WU-17 | Yes | Theme unit OK; timing E2E deferred |
| AC-14 | FR-17 | WU-12/15/17 | Yes | Live SSE multi-device deferred |
| AC-15 | FR-14, BR-12 | WU-16, WU-17 | Yes | Deferred browser OS theme |
| AC-16 | FR-19, NFR-04/10 | WU-21 | Checklist only | Manual audit deferred |
| AC-17 | FR-18, BR-13 | WU-12, WU-17 | Yes | Deferred |

### 9.2 Selected FR / NFR anchors

| ID | Topic | WUs | Notes |
| --- | --- | --- | --- |
| FR-01–04 | Auth / session / inactivity | WU-03 | Login restored after dist crash; activity taxonomy excludes SSE |
| FR-05–07 | Profile / email-change / account delete | WU-04, WU-13, WU-17 | |
| FR-08–19 | Preferences / appearance | WU-12, WU-16, WU-17 | |
| FR-20–28 | Categories / tasks core | WU-05, WU-06 | |
| FR-29–41 | Subtasks / reminders / recurrence | WU-07–09, WU-20 | Skip registry DR-03; this-and-future edit/delete |
| FR-42–52 | List / calendar / dashboard / archive | WU-10/11/18/19 | |
| FR-53–59 | Feedback / notifications / sync / conflict | WU-14–16, WU-20 | |
| FR-60–62 | Network banner / responsive | WU-16, WU-21 | |
| NFR-01 | Encryption at rest (prod) | WU-23 | Checklist documented |
| NFR-02 | Argon2id / secrets | WU-03 | |
| NFR-03 | Ownership | WU-03+ | |
| NFR-04 | WCAG 2.2 AA | WU-21 | Checklist; audit deferred |
| NFR-05/06/08 | Capacity / latency / sync ≤5 s | WU-22, WU-15 | Perf deferred |
| NFR-09 | 30 min inactivity | WU-03 | Integration deferred |

### 9.3 Design decisions (DR) binding implementers

| DR | Topic | Where reflected |
| --- | --- | --- |
| DR-01 | REST `/api` + SSE `/sse` | API routes + SPA proxy |
| DR-02 | Version / 409 | Tasks/categories/preferences/profile services |
| DR-03 | `series_skipped_occurrences` | Schema + domain + worker |
| DR-04 | Reminder offsets | Domain + tasks |
| DR-05 | Civil `dueDate` / `dueTime` | Schema + domain overdue + `toCivilDateString` |
| DR-06 | Outbox replay / full_refresh | SSE module |
| DR-07 | CSRF bootstrap | Auth CSRF endpoints/guards |
| DR-08 | Auth email tokens hashed | Auth + mail |
| DR-16 | Worker 15 s tick | Worker jobs |
| DR-19 | Prod encryption docs | `docs/deploy-encryption-checklist.md` |
| AD-16 | SQLite `node:sqlite` | `packages/database` + API/worker DB modules |

---

## 10. Git status hygiene (no commit / no push)

Observed at **2026-11-29T21:51+05:30**. **No commit or push** was performed.

### 10.1 Working tree (source/docs ready to stage when asked)

Modified tracked paths include: apps (API/web/worker), `packages/database`, `packages/domain`, baselines (`02-architecture.md`, `03-design-review.md`, `04-impl-plan.md`), `05-implementation-report.md`, `README.md`, `.env.example`, `docker-compose.yml`, docs, session state.

Untracked source (should be included in a future commit):

| Path | Role |
| --- | --- |
| `packages/database/src/node-sqlite-driver.ts` | Built-in sqlite driver adapter |
| `packages/database/src/sqlite-path.ts` | Shared DB path resolver |
| `apps/web/src/api/notifications.ts` | Notifications API client |
| `apps/web/src/lib/notifications.ts` | Unread helpers |
| `apps/web/src/lib/notifications.test.ts` | Badge/unread regression tests |
| `apps/web/src/pages/NotificationsPage.tsx` | Notifications UI |

Also modified: `.gitignore` (SQLite/WAL/upload exclusion hardening).

### 10.2 Exclude from version control (verified ignored / absent)

| Category | Paths / pattern | Status |
| --- | --- | --- |
| Secrets | `.env`, `.env.*` (except `.env.example`), keys, `secrets/` | `.env` **not present**; ignore rules present |
| Dependencies | `node_modules/` | Ignored (`!!`) |
| Generated build | `dist/`, `*.tsbuildinfo`, `coverage/` | Ignored (`!!`) |
| Local data | `.data/`, `docker-data/` | Ignored (`!! .data/`) |
| SQLite files | `*.sqlite`, `*.sqlite-wal`, `*.sqlite-shm`, `*.db` | Added to `.gitignore`; live files under `.data/` and `apps/api/.data/` ignored |
| Uploads | `uploads/`, `storage/local/`, and `.data/uploads` via `.data/` | Ignore rules present |
| Cursor approvals / hooks | `.cursor/approvals/`, `.cursor/hooks/last-stop.json` | Ignored |
| Temp scripts | `.tmp/`, `temp/`, ad-hoc `.tmp-inspect-*.js` | Removed / not in status |

Checks:

| Item | Result |
| --- | --- |
| `.data/task-management.sqlite` (+ WAL/SHM) | Present locally; **ignored** |
| `apps/api/.data/task-management.sqlite` (+ WAL/SHM) | Present locally; **ignored** (legacy; not authoritative) |
| Database / secrets / `node_modules` / `dist` in `git status --short` | **No** |
| Temporary inspect scripts | **Not** in working tree |

### 10.3 Suitable for future commit (when human requests)

Source and docs only, for example: `apps/`, `packages/`, `docs/`, `docker/`, `docker-compose.yml`, root manifests, `.gitignore`, `.env.example`, `README.md`, `AGENTS.md`, `05-implementation-report.md`, approved baselines (`02-architecture.md`, `03-design-review.md`, `04-impl-plan.md`). Do **not** stage `.data/`, SQLite files, `.env`, `dist/`, or `node_modules/`.

---

## 11. Explicit non-actions

| Action | Status |
| --- | --- |
| Modify `01-requirements.md` | **Not done** |
| Update `02-architecture.md`, `03-design-review.md`, `04-impl-plan.md` for AD-16 | **Done**, with change history |
| `git commit` | **Not done** (awaiting explicit human request) |
| `git push` | **Not done** |
| Step 6 Review (`06-review.md`) | **Not started** |
| Step 7 Verify / Step 8 PR | **Not started** |
| Database reset / wipe | **Not done** — user data preserved |

---

## 12. Commit / push readiness

| Gate | Status |
| --- | --- |
| Step 5 implementation + AD-16 SQLite | Ready |
| Post-fix recurrence / notifications / login | Ready |
| Unit tests (39) + health/SPA smoke | Ready |
| `LIVE_PASS` this-and-future delete | Ready |
| Git hygiene (DB/secrets/dist/tmp excluded) | Ready |
| Human-authorized `git commit` | **Pending** |
| Human-authorized `git push` | **Pending** (independent of commit) |
| Step 6 | **Pending explicit go-ahead** |

**Readiness statement:** Step 5 is ready for a **final commit** of source and documentation (and a later **push** when separately requested). Do not start Step 6 until the human explicitly authorizes it.

---

## 13. Recommended next human gates

1. Explicitly request **commit** of the Step 5 tree (exclude data/secrets/build artifacts).
2. Explicitly request **push** when remote update is desired.
3. Optionally click-through **Delete this and future** on any leftover Dec 1/2 rows from earlier failed manual deletes.
4. Explicitly authorize **Step 6 Review** when ready (`/sdlc-06-review` or equivalent).

---

*End of Step 5 implementation report.*
