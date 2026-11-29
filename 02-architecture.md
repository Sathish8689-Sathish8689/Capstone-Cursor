# Task Management Application — Architecture

| Field | Value |
| --- | --- |
| Project | Task Management Application |
| SDLC phase | Step 2 — Architecture |
| Status | Approved with refinements; validation findings V1–V13 resolved; persistence changed to SQLite (AD-16) |
| Approved by | Human reviewer |
| Approval date | 2026-11-29 |
| Validation revision | 2026-11-29 — auth-only transactional email; user-initiated session activity; production storage encryption; versioning for mutable aggregates |
| Persistence change | 2026-11-29 — human approved PostgreSQL → SQLite using built-in `node:sqlite` (AD-16). See §18 |
| Source | Approved `requirements.md` (FR/NFR/BR, AC-01–AC-17, R1–R12) |
| Refinements | Argon2id; CSRF; auth rate limiting; idempotent jobs; reliable SSE; inactivity handling; appearance; Docker Compose |

This document is the Step 2 architecture baseline. It does not start Step 3. Requirements alignment R13–R14 is approved and applied in `requirements.md` (see §15).

---

## 1. Goals and constraints

| Driver | Architecture response |
| --- | --- |
| Responsive web only (FR-61, FR-62) | SPA + REST/SSE API; no native clients |
| Private per-user data (FR-02, NFR-03, BR-18) | Ownership checks on every resource operation |
| Multi-device sync ≤5 s (FR-58, NFR-08) | Reliable SSE + SQLite outbox catch-up |
| Session inactivity 30 min (FR-04, NFR-09) | Server sessions; **user-initiated** activity only (§7.5) |
| Reminders / overdue / recurrence (FR-35–FR-41, FR-57) | Idempotent worker; recurrence domain (§6.5) |
| Appearance System/Light/Dark (FR-11–FR-19) | Preference persistence + client theme resolution (§4) |
| Security (NFR-01, NFR-02) | TLS in transit; production encryption at rest; Argon2id; CSRF; auth rate limits |
| Auth messaging | Auth-only transactional email (password reset, email-change verification) (§7.6) |
| Simple deploy | Node.js local runtime; optional Docker Compose (web, api, worker, minio, mail) with a shared SQLite file |
| Perf ≥1,000 tasks/user; list/search/save ≤2 s (NFR-05, NFR-06) | Indexed SQLite; measurement method §8.3 |

Product out-of-scope items remain as in `requirements.md` §4.2. Auth-only transactional email is in scope per requirements §4.1 and Resolution R13.

---

## 2. Technology stack

| Layer | Choice | Rationale |
| --- | --- | --- |
| Client | React + TypeScript (Vite SPA) | Responsive layouts; CSS variables for theme ≤200 ms (NFR-07); WCAG 2.2 AA tooling (NFR-04) |
| API | NestJS (Node + TypeScript) | Auth/tasks/categories/notifications; CSRF; sessions; rate limits; SSE + outbox publisher |
| Worker | NestJS worker process | Recurrence, overdue-once, reminder-due; writes domain rows + outbox |
| Database | SQLite | Ownership, filters/sorts, recurrence, versions, outbox, job ledger |
| Object storage | S3-compatible (MinIO in Compose) | Profile pictures JPG/PNG/WebP ≤2 MB (FR-05) |
| Sync | SSE + SQLite outbox | ≤5 s visibility; works across api and worker processes |
| Mail | SMTP transactional sender | Auth-only: password reset and email-change verification |
| Password hashing | Argon2id | NFR-02 |
| Session | HTTP-only Secure cookies + server sessions | FR-03, FR-04 |
| Deploy | Docker Compose | Simple local/prod-like stack |

**Backend:** N-layered (API → Application → Domain → Infrastructure).  
**Frontend:** Feature modules (auth, tasks, calendar, dashboard, archive, profile, preferences/appearance).

---

## 3. System context and components

### 3.1 Context

```mermaid
flowchart LR
  User[Authenticated user browsers]
  App[Task Management System]
  Mail[Transactional SMTP]
  User -->|HTTPS REST SSE cookies| App
  App -->|Auth-only email| Mail
```

### 3.2 Container diagram

```mermaid
flowchart TB
  subgraph Clients
    Browser[Responsive Web SPA]
  end

  subgraph Compose["Docker Compose stack"]
    Proxy[Reverse proxy TLS]
    Web[Static SPA host]
    API[API service]
    Worker[Background worker]
    DB[(SQLite)]
    Minio[(MinIO object storage)]
    Mail[Mail relay]
  end

  Browser --> Proxy
  Proxy --> Web
  Proxy --> API
  Browser -->|REST CSRF cookie session| API
  Browser -->|SSE cookie session| API
  API --> DB
  API --> Minio
  API --> Mail
  Worker --> DB
  Worker --> Mail
```

### 3.3 Component responsibilities

| Component | Responsibility |
| --- | --- |
| SPA | List, calendar (month/week, Monday start), dashboard, archive; task CRUD; category CRUD; profile/preferences/appearance; field + form-summary validation; success/failure feedback (FR-53); complete-parent warning (FR-34); calendar day create pre-fill (FR-48); SSE reconnect; network-unavailable message (FR-60); theme apply |
| API | Auth register/login/logout/reset; email-change verification send/confirm; session activity on user-initiated requests; CSRF; auth rate limits; CRUD; search/filter/sort/archive queries; preferences; profile + picture; versioned updates; outbox publisher → SSE |
| Worker | Idempotent jobs: recurrence materialize (FR-40), overdue-once (FR-57), reminder-due (FR-35); writes `notifications` + `sse_outbox`; auth email send retries if queued |
| SQLite | Domain data, sessions, versions, `job_runs`, `sse_outbox` |
| MinIO | Profile image blobs |
| Mail relay | Delivers auth-only transactional messages |

---

## 4. Appearance architecture

Covers FR-11–FR-19, NFR-07, NFR-10, BR-11–BR-13.

| Requirement | Design |
| --- | --- |
| FR-11 | Application Preferences → Appearance radio group |
| FR-12 | Mutually exclusive: `system` \| `light` \| `dark` |
| FR-13 | New user seeded with `system` |
| FR-14 | Stored/synced value is `system`; each device resolves via `prefers-color-scheme` |
| FR-15 | `light` / `dark` force that mode |
| FR-16 | Immediate CSS variable / `data-theme` apply to all UI surfaces; no reload (≤200 ms, NFR-07) |
| FR-17 | Preferences API + SSE `preference.updated` across sessions/devices |
| FR-18 | Persist failure: saved value unchanged; UI reverts; clear error |
| FR-19 / NFR-04 / NFR-10 | Shared tokens; WCAG 2.2 AA contrast/focus; accessible radios |
| BR-12 | Device-local resolve for `system` only |

```text
savedAppearance = preference from API (default system)
effectiveTheme =
  light  → light
  dark   → dark
  system → matchMedia('(prefers-color-scheme: dark)') ? dark : light
On OS appearance change: if savedAppearance === system → recompute effectiveTheme (FR-14, AC-15)
```

---

## 5. Data flow

### 5.1 User-initiated request with CSRF and activity

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as DB

  B->>A: User-initiated request cookie plus CSRF if mutation
  A->>A: Validate session not expired
  A->>A: Validate CSRF on mutations
  A->>D: Touch last_activity_at if user-initiated
  A->>A: Authorize owner scope
  A->>D: Business operation plus outbox row when needed
  A-->>B: Response
```

**Activity taxonomy (§7.5):** only **user-initiated** authenticated interactions refresh `last_activity_at`. SSE heartbeats, SSE connect/reconnect, and outbox pollers do **not**.

### 5.2 Versioned update (mutable aggregates)

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as DB
  participant O as sse_outbox

  B->>A: PUT resource id version CSRF
  A->>D: UPDATE where id owner version match
  alt zero rows
    A->>D: Load latest
    A-->>B: 409 plus latest entity
  else success
    D-->>A: New version
    A->>O: Insert event
    A-->>B: 200 plus entity
  end
```

Client shows conflict, presents latest, review/retry (FR-59). No silent overwrite. Applies to **tasks, categories, user_preferences, users (profile)**.

### 5.3 Preference / appearance update

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as DB
  participant O as sse_outbox

  B->>B: Optimistic theme apply
  B->>A: PUT preferences appearance version
  alt persistence fails or version conflict
    A-->>B: Error or 409
    B->>B: Revert to last saved appearance
    B->>B: Show error or conflict retry
  else success
    A->>D: Save preference new version
    A->>O: preference.updated
    A-->>B: Saved preference
  end
```

### 5.4 Worker notification + outbox → SSE

```mermaid
flowchart LR
  Worker[Worker tick] --> Ledger{job_runs claim}
  Ledger -->|claimed| Work[Domain work]
  Ledger -->|exists| Skip[No-op]
  Work --> Notif[Insert notification deduped]
  Work --> Outbox[Insert sse_outbox]
  Outbox --> Pub[API outbox publisher]
  Pub --> SSE[SSE clients]
```

Mute suppresses `reminder_due` only; `overdue` never muted (FR-08, FR-57, BR-21).

### 5.5 Task reschedule and reminders (FR-37, BR-20)

On due-date/time change (user-initiated save):

1. Validate reminders against new schedule.
2. Keep reminders still in the future; **remove** those no longer in the future.
3. If any removed, return/show a clear message to the user.
4. Bump task `version`; write `sse_outbox` `task.updated`.

### 5.6 Auth-only transactional email

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as DB
  participant M as SMTP

  B->>A: Password reset or email-change request
  A->>D: Store hashed token expiry
  A->>M: Send auth transactional email with link
  M-->>B: User opens link
  B->>A: Confirm token
  A->>D: Apply password or email change
```

No product notification emails (reminder/overdue stay in-app only).

---

## 6. Database design

### 6.1 Logical entities

| Entity | Purpose |
| --- | --- |
| `users` | Email unique; Argon2id hash; display name; picture key; **`version`** |
| `sessions` | Session id, user_id, created_at, last_activity_at, csrf_secret, metadata |
| `user_preferences` | appearance, time_zone, date_format, time_format, mute_reminder_due; **`version`**; seeded defaults §6.4 |
| `categories` | owner_id, name (unique per owner, case-insensitive, 1–50 trimmed); **`version`** |
| `tasks` | owner_id; title; description; status; priority; category_id **NULL on category delete**; due_at; archived; recurrence fields; series_id; occurrence_key; **`version`**; created_at; updated_at (system-assigned id + timestamps, FR-22) |
| `subtasks` | task_id; title 1–200; description optional; completed; due_at optional; sort_order — no children, no checklist (FR-29) |
| `checklist_items` | task_id; text 1–500; completed; sort_order — parent only |
| `reminders` | task_id; remind_at; status pending/cancelled/delivered; max 5 per task |
| `notifications` | user_id; type `reminder_due`\|`overdue`; task_id; dedupe_key unique; created_at; read_at |
| `auth_tokens` | purpose reset\|email_change; hashed token; expiry; target email when needed |
| `job_runs` | job_type, partition_key, run_key unique; status; completed_at |
| `sse_outbox` | id/sequence; user_id; event_type; payload; created_at; published_at |

### 6.2 Derived vs stored

| Concept | Storage |
| --- | --- |
| Overdue | Derived on **parent task** only: pending, not archived, due_at past; date-only → end of day in user TZ (FR-28, BR-04, BR-05). Subtask due dates do not make parent overdue |
| Archive | Boolean; status stays Completed (FR-50, BR-01) |
| Dashboard metrics | Derived per FR-49 / BR-23; completion % = 0 when active = 0 |
| Effective theme for `system` | Device-resolved; not stored |

### 6.3 Indexing (NFR-05, NFR-06)

| Access path | Index |
| --- | --- |
| List by due | `(owner_id, archived, due_at ASC NULLS LAST)` |
| Filters | `(owner_id, archived, status)`, `(owner_id, archived, priority)`, `(owner_id, archived, category_id)` |
| Search | Trigram/FTS on task title + description; join category name; **do not** index-search subtask/checklist text (FR-43) |
| Reminders worker | pending reminders by `remind_at` |
| Overdue worker | partial `(due_at)` where status pending and not archived |
| Sessions | `(last_activity_at)` |
| Outbox | `(published_at NULLS FIRST, id)`, `(user_id, id)` |
| Job ledger | unique `(job_type, partition_key, run_key)` |

### 6.4 Preference and user seeding (FR-09, FR-10, FR-13, BR-25)

On register:

| Field | Default |
| --- | --- |
| appearance | `system` |
| time_zone | IANA TZ from client (browser/OS) at registration |
| date_format | `DD/MM/YYYY` |
| time_format | `12-hour` |
| mute_reminder_due | false |
| language | English only for this release (not user-configurable) |

### 6.5 Category delete (FR-20)

Deleting a category sets `tasks.category_id = NULL` for that owner (`ON DELETE SET NULL` or equivalent transaction). Category name uniqueness: case-insensitive per owner.

### 6.6 Recurrence domain (FR-24, FR-39, FR-40, FR-41, BR-16, BR-19, BR-24)

| Rule | Design |
| --- | --- |
| Patterns | daily, weekly, monthly, yearly; optional **inclusive** end date |
| Weekly | User selects one or more weekdays; **Monday** is first day of week (calendar + recurrence) |
| Invalid day | Monthly/yearly clamp to last day of month |
| Due date | Required for recurring tasks |
| Materialize | Worker creates next occurrence from schedule **whether or not** prior completed; `occurrence_key` / unique `(series_id, occurrence_due_at)` prevents duplicates |
| Reminders on new occurrence | Copy as offsets relative to new due date |
| Edit one | Update that occurrence only; others unchanged |
| Edit this and future | Update selected + future; may split series from edit point; earlier occurrences unchanged |
| Delete this | Soft-remove/hard-delete that occurrence only; past unchanged |
| Delete this and future | Delete selected + future; past unchanged |
| Permanent delete | Confirmed task delete is permanent (FR-24, BR-06) |

### 6.7 Reminder lifecycle (FR-35–FR-38, BR-10, BR-20)

| Event | Behavior |
| --- | --- |
| Create/update | ≤5; may be after due date if still in the future |
| Complete / delete / archive | Cancel pending reminders |
| Reschedule | §5.5 — drop non-future; message if any removed |
| Restore archive or Pending from Completed | Reminders may be configured again (FR-38) |

### 6.8 Account and task deletion

- Account: reauth email+password → immediate hard delete of personal data, tasks, related rows, profile object; sessions invalidated (FR-06, FR-07, BR-22).
- Task: confirmed permanent delete (BR-06). Archive/restore is the recovery path for completed work, not undelete after permanent delete.

### 6.9 Read-model / query rules (FR-42–FR-52, BR-14, BR-15)

| Concern | Rule |
| --- | --- |
| List | Default non-archived; archive view is separate and searches/filters/sorts **archived only** (FR-51) |
| Search | Case-insensitive partial on title, description, category name; exclude subtask/checklist text (FR-43) |
| Filter combine | Different filter types **AND**; values within one type **OR** (FR-44, BR-14) |
| Due-date filters | Overdue, Today, Next 7 days, No due date, Custom range |
| Sort | Default due date ASC, nulls last either direction; also status/priority/category/due asc|desc; priority asc = Low, Medium, High; status asc = Pending, Completed (FR-45, BR-15) |
| Scope | Search/filter/sort include pending + completed; exclude archived from default results; subtasks via parent (FR-46) |
| Calendar | Month + week; Monday start; due-dated tasks only; create from day pre-fills that due date (FR-47, FR-48) |
| Dashboard | Counts per FR-49; actions view/edit/toggle complete/create (FR-48) |

---

## 7. Security architecture

### 7.1 Argon2id

Argon2id for passwords; minimum 15 characters; verify on login and reauthentication. Passwords, session ids, CSRF secrets, reset/email-change tokens never in logs or API bodies (NFR-02, FR-54).

### 7.2 CSRF protection

Session cookie: `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict` where compatible). Synchronizer CSRF token on all `POST`/`PUT`/`PATCH`/`DELETE`.

### 7.3 Auth rate limiting

| Endpoint class | Limit intent |
| --- | --- |
| Login | Per IP and per email; backoff |
| Register | Per IP |
| Password reset request/confirm | Per IP and per email/token |
| Email-change request/confirm | Per session/IP |
| Reauthentication (account delete) | Per session/IP |

### 7.4 Authorization and transport

- TLS at Compose proxy (NFR-01 in transit).
- Owner scope on tasks, categories, profile, preferences, reminders, notifications (NFR-03).
- Uploads: JPG/PNG/WebP ≤2 MB; MinIO; controlled URLs.

### 7.5 Session inactivity — user-initiated activity

| Rule | Behavior |
| --- | --- |
| Idle timeout | 30 minutes since `last_activity_at` |
| **Counts as activity** | User-initiated authenticated actions: navigation-driven data loads the user caused, form submits, explicit mutations, explicit refreshes, preference/profile/task interactions |
| **Does not count** | SSE connect/reconnect; SSE comment/heartbeat; API outbox publisher polls; worker traffic; pure keep-alive |
| Expiry | 401 on REST; SSE `session.expired` then close; SPA sign-in |
| Concurrent sessions | Independent; sign-out ends current session |
| Clock | Server authoritative |

Aligned with FR-04 / NFR-09 / Resolution R14.

### 7.6 Auth-only transactional email

| Allowed mail | Purpose |
| --- | --- |
| Password reset | FR-01 |
| Email-change verification | FR-05 |

Not used for reminders, overdue, marketing, or general product notifications (those remain in-app per FR-57). Tokens hashed at rest; links expire; rate limited (§7.3).

Aligned with requirements §4.1 / §4.2 / Resolution R13.

### 7.7 Production storage encryption (NFR-01 at rest)

| Store | Production | Local Compose |
| --- | --- | --- |
| SQLite | Encrypted volumes / managed disk encryption (LUKS or cloud volume encryption) for the database file | Optional; document that prod requires encryption |
| MinIO / object storage | Server-side encryption (SSE-S3 or equivalent) + encrypted volumes | Dev may omit SSE; prod enabled |
| Secrets | Env/secret files not in git; not logged | Same |
| Sensitive columns | Passwords/tokens hashed; session secrets random | Same |

Architecture treats **encrypted disks/volumes + object SSE in production** as the NFR-01 at-rest control for tasks, reminders, preferences, and PII.

---

## 8. Reliable SSE synchronization

### 8.1 Requirements

FR-58 / NFR-08: same account sees same tasks, profile, and saved preferences within five seconds under normal network conditions.

### 8.2 SQLite outbox (default for Compose)

| Mechanism | Detail |
| --- | --- |
| Write path | API and worker insert into `sse_outbox` in the **same transaction** as the domain change when feasible |
| Publish path | API publisher polls unpublished rows, pushes to per-user SSE connections, marks `published_at` |
| Event types | `task.*`, `category.*`, `preference.updated`, `profile.updated`, `notification.created`, `session.expired` |
| Event id | Monotonic outbox `id` for `Last-Event-ID` |
| Reconnect | Exponential backoff + `Last-Event-ID`; replay unpublished/missed; if gap too old → full refresh of affected collections |
| Multi-process | Outbox is the bus between worker and API (no in-process assumption) |
| Appearance | `preference.updated` applies theme without reload on other devices |

### 8.3 Measurement (R12)

**Normal network:** ≤50 ms RTT to API, no artificial loss, ≤1,000 tasks/user.

| Metric | Method |
| --- | --- |
| List / search / save ≤2 s | p95 handler + client RTT under 1,000-task seed |
| Cross-device ≤5 s | Mutate on A; p95 time until B reflects via SSE |

---

## 9. Idempotent background jobs

| Job | Idempotency key | Effect |
| --- | --- | --- |
| Recurrence materialize | `recurrence:{series_id}:{occurrence_due_at}` | Create next occurrence once; copy reminder offsets |
| Reminder due | `reminder_due:{reminder_id}` | Notify once; skip if muted |
| Overdue once | `overdue:{task_id}:{due_at}` | Notify once |
| Reminder cancel | Domain transaction on complete/delete/archive | Cancel pending |

Ledger pattern: insert `job_runs` … `ON CONFLICT DO NOTHING`; perform work; unique `notifications.dedupe_key`; complete job. Stale `running` rows reclaimable only when work remains safely idempotent.

---

## 10. Deployment (Docker Compose)

```mermaid
flowchart TB
  subgraph compose [docker-compose]
    proxy[proxy]
    web[web]
    api[api]
    worker[worker]
    db[sqlite]
    minio[minio]
    mail[mail]
  end
  proxy --> web
  proxy --> api
  api --> db
  api --> minio
  api --> mail
  worker --> db
  worker --> mail
```

| Service | Role |
| --- | --- |
| `proxy` | TLS; `/` → web; `/api`, `/sse` → api |
| `web` | SPA static assets |
| `api` | HTTP API + SSE + outbox publisher |
| `worker` | Scheduled/idempotent jobs |
| `sqlite` | Shared SQLite file on a persistent volume; **prod: encrypted volume** |
| `minio` | Profile pictures; **prod: SSE + encrypted volume** |
| `mail` | SMTP relay for auth-only mail |

Secrets via uncommitted env files. Migrations run when the API or worker starts. Healthchecks on api and minio. The approved local runtime is Node.js plus the SQLite file and does not require Compose.

---

## 11. UX and feedback rules (selected FRs)

| ID | Architecture |
| --- | --- |
| FR-34 | Completing parent with incomplete subtask/checklist → warning; user may proceed |
| FR-48 | Dashboard and calendar support view details, edit, toggle complete/pending, create; calendar day create pre-fills due date |
| FR-53 | Success and failure feedback for task create/edit/delete/complete/archive/restore, profile, preferences, appearance |
| FR-54 | Actionable errors; no secrets |
| FR-55 | Field-level errors + form-level summary when multiple |
| FR-56 | Validate title 1–200, description ≤5000, status, priority, category ownership, dates, future reminders, recurrence (+ due date), email, password ≥15, appearance enum |
| FR-60 | Network unavailable → message; no full offline mode |
| NFR-04 | App-wide WCAG 2.2 AA: keyboard, focus, labels, screen reader, contrast; appearance radios included |

---

## 12. Architecture decisions

| ID | Decision | Why |
| --- | --- | --- |
| AD-01 | React+Vite SPA + NestJS API | Clear SPA/API boundary; one language; Compose-friendly |
| AD-02 | PostgreSQL (superseded by AD-16) | Original persistence choice for ownership, filters, recurrence, versions, and outbox |
| AD-16 | SQLite via built-in `node:sqlite` | Approved 2026-11-29. Same ownership, filters, recurrence, versions, outbox, and job ledger without a separate database server |
| AD-03 | Server sessions + cookies | Inactivity, CSRF, concurrent devices |
| AD-04 | Argon2id | NFR-02 |
| AD-05 | CSRF synchronizer | Defense in depth for cookie sessions |
| AD-06 | Auth rate limiting | Reduce stuffing/reset abuse |
| AD-07 | SSE + SQLite outbox | ≤5 s sync across api/worker processes |
| AD-08 | User-initiated session activity | Idle tabs with SSE do not immortalize sessions |
| AD-09 | Idempotent job ledger | Safe retries for recurrence/notifications |
| AD-10 | Docker Compose only | Simple deployment |
| AD-11 | N-layered API | Dense cross-cutting authz/CSRF/ownership |
| AD-12 | Appearance sync `system` + local resolve | FR-14 / FR-17 |
| AD-13 | Auth-only transactional email | Enables FR-01 reset and FR-05 email verify without product notification email |
| AD-14 | Version all mutable aggregates | FR-59 for tasks, categories, preferences, profile |
| AD-15 | Production volume + object encryption | NFR-01 at rest |

---

## 13. Requirements traceability

### 13.1 Functional requirements

| ID | Architecture coverage |
| --- | --- |
| FR-01 | Auth module; Argon2id; unique email; reset via auth email §7.6 |
| FR-02 | Single role; owner scope |
| FR-03 | Multi-session rows; sign-out |
| FR-04 | 30-minute idle; user-initiated activity §7.5; R14 |
| FR-05 | Profile fields; MinIO; email-change token + auth email |
| FR-06 | Confirm + reauth before delete |
| FR-07 | Immediate hard delete |
| FR-08 | Preferences fields; mute reminder only |
| FR-09 | TZ preference; date-only end-of-day in TZ; seed from browser |
| FR-10 | English; date/time formats + defaults §6.4 |
| FR-11–FR-19 | §4 |
| FR-20 | Categories CRUD; uniqueness; delete → NULL category_id §6.5 |
| FR-21 | Single optional category_id |
| FR-22 | Task fields; system id/timestamps |
| FR-23 | Title required; defaults Pending/Medium; recurrence needs due |
| FR-24 | CRUD + confirm delete; series delete scopes §6.6 |
| FR-25 | Status toggle; archive flag separate |
| FR-26 | Priority enum |
| FR-27 | Past due allowed |
| FR-28 | Overdue derivation §6.2 |
| FR-29–FR-32 | Subtask/checklist schema; one level; sort_order |
| FR-33–FR-34 | Domain ignores child completion for parent; SPA warning §11 |
| FR-35–FR-38 | Reminders §6.7; in-app delivery via worker |
| FR-39–FR-41 | Recurrence §6.6 |
| FR-42–FR-52 | Read-model §6.9; dashboard/calendar SPA |
| FR-53–FR-56 | §11 validation/feedback |
| FR-57 | Notification types; mute; worker jobs |
| FR-58 | SSE + outbox §8 |
| FR-59 | Versioned mutable aggregates §5.2 |
| FR-60 | Offline message; no offline mode |
| FR-61–FR-62 | Responsive SPA; browsers last two majors (QA matrix) |

### 13.2 Non-functional

| ID | Coverage |
| --- | --- |
| NFR-01 | TLS §7.4; at-rest prod encryption §7.7 |
| NFR-02 | Argon2id; redaction; password length |
| NFR-03 | Owner-scoped access |
| NFR-04 | WCAG 2.2 AA §11; appearance radios §4 |
| NFR-05 | Capacity + indexes §6.3 |
| NFR-06 | Indexes + measurement §8.3 |
| NFR-07 | Client theme apply ≤200 ms §4 |
| NFR-08 | SSE outbox §8 |
| NFR-09 | Inactivity §7.5; R14 |
| NFR-10 | Theme token consistency §4 |

### 13.3 Business rules

| ID | Coverage |
| --- | --- |
| BR-01–BR-03 | Status/priority enums; archive not a status |
| BR-04–BR-05 | Overdue + date-only TZ end |
| BR-06 | Permanent delete vs archive/restore |
| BR-07–BR-10 | One category; one subtask level; child≠parent status; ≤5 reminders |
| BR-11–BR-13 | Appearance §4 |
| BR-14–BR-15 | Filter/sort §6.9 |
| BR-16 | Recurrence not gated on completion §6.6 |
| BR-17 | Title/description limits §11 |
| BR-18 | Ownership |
| BR-19 | Recurrence requires due date |
| BR-20 | Reschedule drops non-future reminders §5.5 |
| BR-21 | Notification mute rules |
| BR-22 | Immediate account delete |
| BR-23 | Dashboard formulas §6.2 / §6.9 |
| BR-24 | Monday first |
| BR-25 | Default date format + password length §6.4 / §7.1 |

### 13.4 Acceptance criteria

| AC | Requirements | Architecture |
| --- | --- | --- |
| AC-01 | FR-22, FR-24, FR-25, BR-01 | Task schema; status/archive; delete scopes §6.6 |
| AC-02 | FR-21, FR-22, FR-26, BR-03 | Category optional; priority; task fields |
| AC-03 | FR-29–FR-34 | Subtasks/checklists §6.1; warning §11 |
| AC-04 | FR-35, FR-37, FR-39–FR-41, BR-19, BR-20 | Reminders §6.7; reschedule §5.5; recurrence §6.6 |
| AC-05 | FR-43–FR-46, BR-14, BR-15 | Query rules §6.9 |
| AC-06 | FR-42, FR-47, BR-24 | List + calendar Monday §6.9 |
| AC-07 | FR-28, FR-49, BR-04, BR-23 | Overdue + dashboard §6.2 / §6.9 |
| AC-08 | FR-50–FR-52, BR-01 | Archive flag + archive view §6.9 |
| AC-09 | FR-05, FR-08–FR-10 | Profile, preferences, seeding §6.4 |
| AC-10 | FR-53–FR-57, BR-21 | Feedback/validation §11; notifications §9 |
| AC-11 | FR-02, FR-58, FR-61, NFR-01/03/06/08 | Authz, TLS/encryption, SSE, SPA |
| AC-12 | FR-13, BR-11 | Default `system` §4 / §6.4 |
| AC-13 | FR-16, NFR-07 | Immediate theme §4 |
| AC-14 | FR-17 | Persist + SSE preference §4 / §8 |
| AC-15 | FR-14, BR-12 | Store `system`; device resolve §4 |
| AC-16 | FR-19, NFR-04, NFR-10 | Tokens + a11y §4 / §11 |
| AC-17 | FR-18, BR-13 | Revert on save failure §4 / §5.3 |

### 13.5 Validation findings resolution

| Finding | Resolution |
| --- | --- |
| V1 Auth delivery | Auth-only transactional email §7.6; requirements R13 |
| V2 Worker→SSE | SQLite `sse_outbox` default §8.2 |
| V3 Activity vs FR-04 | User-initiated activity §7.5; requirements R14 |
| V4 NFR-01 at rest | Production encryption §7.7 |
| V5 Recurrence edit/delete | §6.6 |
| V6 Reschedule reminders | §5.5 / §6.7 |
| V7 Concurrency scope | Version tasks, categories, preferences, profile §5.2 |
| V8 Query semantics | §6.9 |
| V9 Preference seeding | §6.4 |
| V10 Category delete | §6.5 |
| V11 FR-34/48/53 UX | §11 |
| V12 FR-14 citation | Fixed in §4 |
| V13 Traceability | Per-ID tables §13 |

---

## 14. Revalidation summary

| Set | Result |
| --- | --- |
| FR-01–FR-62 | Covered; FR-01/05/04/57 aligned with R13–R14 in requirements |
| NFR-01–NFR-10 | Covered; NFR-09 aligned with R14 |
| BR-01–BR-25 | Covered |
| AC-01–AC-17 | Covered via mapped FR/BR + architecture sections |
| Cross-doc consistency | requirements R13–R14 match architecture §7.5–§7.6; no open §15 flags |
| Feasibility | Outbox sync; auth mail; prod encryption |

---

## 15. Requirements alignment record (R13–R14)

| # | Resolution | Applied in `requirements.md` | Architecture |
| --- | --- | --- | --- |
| R-A → R13 | Auth-only transactional email in scope; product email notifications out of scope | §4.1, §4.2, FR-01, FR-05, FR-57, §9 | §7.6, AD-13 |
| R-B → R14 | User-initiated authenticated activity; SSE/keep-alive excluded | FR-04, NFR-09, §9 | §7.5, AD-08 |

Status: **Approved and applied** 2026-11-29. No further requirements changes pending for this alignment.

---

## 16. Explicit non-goals for this phase

- Step 3 detailed design / API contracts / UI wireframes — not started.
- Git commit or push — not performed.

---

## 17. Approval record

| Item | Value |
| --- | --- |
| Prior proposal | Chat Step 2 architecture |
| Human decisions | Approve with refinements; resolve V1–V13; approve R13–R14 requirements updates |
| Documents | `requirements.md` and `architecture.md` aligned |
| Next | Awaiting human instruction for Step 3 |

---

## 18. Change history — persistence (AD-16)

| Date | Change |
| --- | --- |
| 2026-11-29 | Original approved architecture selected PostgreSQL (AD-02), including `sse_outbox`, job ledger, and trigram-backed search. |
| 2026-11-29 | Human approved replacing PostgreSQL with SQLite using Node.js built-in `node:sqlite` (AD-16). TypeORM uses the `better-sqlite3` driver contract with a custom driver class over `DatabaseSync`. No native `better-sqlite3` or `sqlite3` addon is installed. |

Effects of AD-16:

- The database file is created automatically. Default path is `.data/task-management.sqlite` (`SQLITE_PATH`, or `DATABASE_URL` when it starts with `sqlite:`).
- Schema migrations run at API and worker startup (`migrationsRun: true`, `synchronize: false`).
- WAL mode and a busy timeout allow the API and worker to share one file.
- PostgreSQL-only SQL is not used: no extensions, `gen_random_uuid()`, `jsonb`, `smallint[]`, `timestamptz`, `bigserial`, or trigram indexes. UUIDs are generated in the application. JSON columns use text. Booleans are stored as 0/1.
- Task search and filter stay in application code. Category uniqueness uses a unique index on `(owner_id, LOWER(name))`.
- Functional requirements and security controls are unchanged: Argon2id, CSRF, HTTP-only sessions, ownership, hashed auth tokens, rate limits, optimistic versioning, the SSE outbox, the job ledger, and the recurrence skip registry.
- `requirements.md` is unchanged. Design review and implementation plan record the same change in their change histories.
