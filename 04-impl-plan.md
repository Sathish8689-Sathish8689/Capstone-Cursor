# Task Management Application — Implementation Plan

| Field | Value |
| --- | --- |
| Project | Task Management Application |
| SDLC phase | Step 4 — Implementation Planning |
| Status | Approved |
| Approval date | 2026-11-29 |
| Approved by | Human reviewer |
| Baselines | Approved `01-requirements.md` (R1–R14); approved `02-architecture.md` (V1–V13) |
| Design input | Approved `03-design-review.md` (Conditional Pass; DR-01–DR-25) |
| Planner role | Implementation Planner (`04-impl-planner`) |
| Next phase | Step 5 — Implementation — **not started** (awaits explicit human instruction) |

This document is the approved Step 4 plan. It records mandatory design decisions (including DR-01–DR-08), work breakdown, risks, complete DTO contracts, AC→test mapping, and tracking for all 25 design-review findings. It does **not** rewrite `01-requirements.md` or `02-architecture.md`. It does **not** authorize application code, commit, push, or Step 5.

**Human approval notes (2026-11-29):** Approve with minor edits — clarify DELETE/action version handling; prevent deleted recurring occurrences from regenerating; ensure reliable SSE replay; include complete DTOs and AC-01–AC-17 test mapping; track all 25 design findings; resolve DR-01–DR-08 at planning level before implementation; preserve baselines; keep hooks deferred; no commit/push/Step 5.

---

## 1. Goals and gates

| Gate | Status |
| --- | --- |
| Resolve DR-01–DR-08 at planning level | **Resolved** — §3 |
| Track DR-01–DR-25 | **Tracked** — §10 |
| Produce work units, risks, verification | **Done** — §5–§7 |
| Complete DTO catalog | **Done** — §4 |
| AC-01–AC-17 test mapping | **Done** — §8 |
| Preserve `01-requirements.md` / `02-architecture.md` | In force |
| Hooks changes | Deferred (unchanged) |
| Write application code (Step 5) | Blocked until explicit human go-ahead |
| Commit / push | Not performed; not authorized by this approval |

**Implementation gate:** Step 5 must not begin until the human explicitly instructs it. DR-01–DR-08 are closed in this plan and bind implementers.

---

## 2. Stack and constraints (from architecture)

| Layer | Choice |
| --- | --- |
| Client | React + TypeScript (Vite SPA) |
| API | NestJS (N-layered) |
| Worker | NestJS worker |
| DB | SQLite via Node.js built-in `node:sqlite` (AD-16; supersedes PostgreSQL) |
| Objects | MinIO (S3-compatible); local disk adapter until MinIO is used |
| Sync | SSE + SQLite transactional outbox |
| Mail | SMTP auth-only (password reset, email-change) |
| Auth | Argon2id; HTTP-only Secure cookies; CSRF; rate limits |
| Deploy | Docker Compose |

Out-of-scope items remain as in `01-requirements.md` §4.2 (DR-25).

---

## 3. Mandatory design decisions (DR-01–DR-08 resolved)

### 3.1 DR-01 — REST / SSE surface

Base path: `/api` for REST. SSE: `/sse` (cookie session). Proxy routes `/` → web, `/api` and `/sse` → api.

| Area | Methods and paths |
| --- | --- |
| CSRF | `GET /api/auth/csrf` |
| Auth | `POST /api/auth/register`, `/login`, `/logout`; `GET /api/auth/me` |
| Password reset | `POST /api/auth/password-reset/request`, `/password-reset/confirm` |
| Email change | `POST /api/auth/email-change/request`, `/email-change/confirm` |
| Reauth | `POST /api/auth/reauthenticate` |
| Categories | `GET/POST /api/categories`; `GET/PUT/DELETE /api/categories/:id` |
| Tasks | `GET/POST /api/tasks`; `GET/PUT/DELETE /api/tasks/:id` |
| Task actions | `POST /api/tasks/:id/complete`, `/pending`, `/archive`, `/restore` |
| Dashboard | `GET /api/dashboard` |
| Preferences | `GET/PUT /api/preferences` |
| Profile | `GET/PUT /api/profile`; `POST /api/profile/picture`; `DELETE /api/account` |
| Notifications | `GET /api/notifications`; `PATCH /api/notifications/:id/read` |
| SSE | `GET /sse` with `Last-Event-ID` |

DTO shapes: §4. Error envelope: §4.12.

**Status:** Resolved.

### 3.2 DR-02 — Version field and 409 conflict (including DELETE and actions)

| Rule | Decision |
| --- | --- |
| Versioned aggregates | `tasks`, `categories`, `user_preferences`, `users` (profile) — integer `version`, start at `1` |
| Optimistic lock | `UPDATE … WHERE id = $id AND owner_id = $owner AND version = $expected`; on 0 rows → conflict or not-found |
| Success | Return entity with incremented `version` (except DELETE — see below) |
| Conflict | HTTP **409** with body §4.12.2; includes `latest` aggregate (full DTO). No silent overwrite (FR-59) |

#### Version on PUT

Request body **must** include `version` (integer). Mismatch → 409.

#### Version on DELETE

| Endpoint | Version supply | On mismatch | On success |
| --- | --- | --- | --- |
| `DELETE /api/tasks/:id` | JSON body `{ "version": n, "deleteScope"?: … }` | 409 + `latest` | **204** No Content |
| `DELETE /api/categories/:id` | JSON body `{ "version": n }` | 409 + `latest` | **204** |
| `DELETE /api/account` | After reauth; body `{ "email", "password", "confirm": true }` (no resource version) | N/A | **204**; all user data removed |

Clients that cannot send DELETE bodies may use header `If-Match: "<version>"` as an equivalent for task/category DELETE. If both are present they must agree.

#### Version on task actions

`POST …/complete|pending|archive|restore` bodies **must** include `version`. Behavior:

| Result | Response |
| --- | --- |
| Version matches; action applied | **200** + updated `TaskDto` |
| Version mismatch | **409** + `latest` |
| Business rule fail (e.g. archive while not Completed) | **422** with error envelope (not 409) |
| Not found / not owner | **404** |

Session activity: these POSTs are user-initiated and refresh `last_activity_at`. SSE does not.

**Status:** Resolved.

### 3.3 DR-03 — Recurrence edit/delete and anti-regeneration

| Action | Behavior |
| --- | --- |
| Edit this only | Update that occurrence row; other occurrences unchanged |
| Edit this + future | Series split at edit point: selected + future get new `series_id` and updated recurrence fields; earlier keep old `series_id` |
| Delete this only | Require confirm + version. **Hard-delete** the occurrence row. Insert `series_skipped_occurrences(series_id, occurrence_key)` so the worker **must not** recreate it |
| Delete this + future | Require confirm + version. Hard-delete selected + all later occurrences. Set series `recurrence_end_date` to the **day before** the selected occurrence’s due date (inclusive end semantics: no occurrence on/after selected). Also insert skip rows for each deleted `occurrence_key` (defense in depth) |
| Duplicate guard | Unique `(series_id, occurrence_key)` where `occurrence_key` = civil due date `YYYY-MM-DD` |
| Materialize | Worker creates next occurrence **only if** (a) due date ≤ inclusive recurrence end (if set), (b) no existing row for `(series_id, occurrence_key)`, (c) **no** row in `series_skipped_occurrences` for that key |
| Permanent delete | Confirmed deletes are permanent for the task row (FR-24, BR-06). Skip registry is not user-visible undelete |

**`series_skipped_occurrences`**

| Column | Type |
| --- | --- |
| `series_id` | UUID NOT NULL |
| `occurrence_key` | TEXT NOT NULL (`YYYY-MM-DD`) |
| `skipped_at` | TIMESTAMPTZ NOT NULL |
| PK | `(series_id, occurrence_key)` |

Account/task cascade deletes remove skip rows with the series.

**Status:** Resolved.

### 3.4 DR-04 — Reminder offsets for recurrence copy

| Rule | Decision |
| --- | --- |
| Columns | `remind_at TIMESTAMPTZ` (absolute) + `offset_from_due_minutes INT` (signed) |
| Create/update | Client sends reminder date/time; server stores absolute `remind_at` and derives offset from the occurrence’s overdue-cutoff instant |
| Materialize | Copy `offset_from_due_minutes`; set `remind_at` = new cutoff + offset; status `pending` |
| Max | 5 per task |
| Cancel | On complete, delete, or archive — pending → `cancelled` |
| Reschedule | Drop reminders no longer in the future; keep valid future; message if any removed (FR-37) |

**Status:** Resolved.

### 3.5 DR-05 — Civil date / datetime wire and storage

| Layer | Decision |
| --- | --- |
| Wire | `dueDate: string \| null` (`YYYY-MM-DD`); `dueTime: string \| null` (`HH:mm`, 24h); both null = no due |
| Storage | `due_date DATE NULL`; `due_time TIME NULL` |
| Overdue cutoff | In user preference IANA TZ: if `due_time` set → that local datetime; if date-only → end of that civil day (FR-09, FR-28, BR-05) |
| Past due | Allowed (FR-27) |
| Calendar | Task appears on `due_date` only; null date → not on calendar |
| Recurrence | Requires non-null `dueDate` (FR-39, BR-19) |

**Status:** Resolved.

### 3.6 DR-06 — Reliable SSE replay

| Rule | Decision |
| --- | --- |
| Write | Insert `sse_outbox` in the **same transaction** as the domain change (API and worker) |
| Identity | Monotonic bigint `id`; used as SSE `id:` / `Last-Event-ID` |
| Retention | Keep rows **7 days** from `created_at`; scheduled prune thereafter |
| Publish | API publisher polls unpublished (`published_at IS NULL`) at ≤1 s; push to that user’s live connections; set `published_at` on first successful fan-out attempt (or mark published when written to connection buffers). **Replay does not depend on `published_at`** |
| Replay | On connect/reconnect with `Last-Event-ID=N`, stream all rows for that `user_id` with `id > N` and `created_at` within retention, ordered by `id` ascending — includes already-published events |
| Gap too old | If `N` is not found and there exists any retained event with `id ≤ N` missing (or `N` older than retention min id for user) → emit SSE event `sync.full_refresh` with `{ reason: "gap_too_old" }`; client reloads tasks, categories, preferences, profile, notifications |
| Heartbeats | SSE comments/`:heartbeat` — **no** event id; do **not** advance client `Last-Event-ID`; do **not** count as session activity |
| Multi-device | Each connection replays independently from its own `Last-Event-ID` |
| Failure | If push fails, leave `published_at` null for retry; durable row remains for replay |

Event types: `task.created`, `task.updated`, `task.deleted`, `category.*`, `preference.updated`, `profile.updated`, `notification.created`, `session.expired`, `sync.full_refresh`.

**Status:** Resolved.

### 3.7 DR-07 — CSRF bootstrap

1. `GET /api/auth/csrf` returns `{ "csrfToken": "…" }` (establishes or uses session cookie as designed).
2. Login/register responses also include `csrfToken`.
3. Client sends header `X-CSRF-Token` on every `POST`/`PUT`/`PATCH`/`DELETE`, including multipart picture upload.
4. Cookie: `HttpOnly`, `Secure`, `SameSite=Lax` (DR-20).

**Status:** Resolved.

### 3.8 DR-08 — Auth email tokens

| Item | Decision |
| --- | --- |
| Password-reset TTL | 1 hour |
| Email-change TTL | 24 hours |
| Use | One-time; mark consumed on successful confirm |
| Storage | Store **hash only** (SHA-256 of token); never log or return plaintext token after issue |
| Links | SPA `/reset-password?token=…`, `/confirm-email?token=…` → confirm APIs |
| Rate limits | Architecture §7.3 |
| Request response | Generic success (no email enumeration); SMTP failure does not reveal whether email exists |

**Status:** Resolved.

---

## 4. Complete DTO catalog

Conventions: JSON camelCase; timestamps ISO-8601 UTC (`…Z`); enums as strings below; null means unset where allowed.

### 4.1 Shared enums

| Name | Values |
| --- | --- |
| `Appearance` | `system` \| `light` \| `dark` |
| `DateFormat` | `DD/MM/YYYY` \| `MM/DD/YYYY` |
| `TimeFormat` | `12-hour` \| `24-hour` |
| `TaskStatus` | `pending` \| `completed` |
| `Priority` | `high` \| `medium` \| `low` |
| `RecurrenceFrequency` | `daily` \| `weekly` \| `monthly` \| `yearly` |
| `Weekday` | `mon` \| `tue` \| `wed` \| `thu` \| `fri` \| `sat` \| `sun` |
| `ReminderStatus` | `pending` \| `cancelled` \| `delivered` |
| `NotificationType` | `reminder_due` \| `overdue` |
| `DueFilter` | `overdue` \| `today` \| `next7` \| `none` \| `custom` |
| `SortField` | `due` \| `status` \| `priority` \| `category` |
| `SortOrder` | `asc` \| `desc` |
| `DeleteScope` | `this` \| `this_and_future` |
| `EditScope` | `this` \| `this_and_future` |

### 4.2 Auth

**`POST /api/auth/register`**

```json
{
  "email": "user@example.com",
  "password": "string-min-15-chars",
  "displayName": "string",
  "timeZone": "America/New_York"
}
```

Response `201`: `AuthSessionDto`.

**`POST /api/auth/login`**

```json
{ "email": "user@example.com", "password": "string" }
```

Response `200`: `AuthSessionDto`.

**`AuthSessionDto`**

```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "displayName": "string",
    "pictureUrl": "string|null",
    "version": 1
  },
  "csrfToken": "string",
  "preferences": { "$ref": "PreferencesDto" }
}
```

**`POST /api/auth/logout`** — empty body; CSRF required; `204`.

**`GET /api/auth/me`** — `200`: `{ "user": UserDto, "preferences": PreferencesDto }`.

**`GET /api/auth/csrf`** — `200`: `{ "csrfToken": "string" }`.

**`POST /api/auth/password-reset/request`**

```json
{ "email": "user@example.com" }
```

Response `200`: `{ "ok": true }` (always, if rate limit allows).

**`POST /api/auth/password-reset/confirm`**

```json
{ "token": "string", "newPassword": "string-min-15" }
```

Response `204`.

**`POST /api/auth/email-change/request`**

```json
{ "newEmail": "new@example.com" }
```

Response `200`: `{ "ok": true }`.

**`POST /api/auth/email-change/confirm`**

```json
{ "token": "string" }
```

Response `200`: `UserDto` (new email applied; `version` bumped).

**`POST /api/auth/reauthenticate`**

```json
{ "email": "user@example.com", "password": "string" }
```

Response `200`: `{ "reauthToken": "string", "expiresAt": "ISO-8601" }` (short-lived; required for account delete).

### 4.3 User and profile

**`UserDto`**

```json
{
  "id": "uuid",
  "email": "user@example.com",
  "displayName": "string",
  "pictureUrl": "string|null",
  "version": 1
}
```

**`PUT /api/profile`**

```json
{
  "version": 1,
  "displayName": "string"
}
```

Response `200`: `UserDto`. Email changes only via email-change flow.

**`POST /api/profile/picture`** — `multipart/form-data`: field `file` (JPG/PNG/WebP ≤2 MB); CSRF header required. Response `200`: `UserDto`.

**`DELETE /api/account`**

```json
{
  "email": "user@example.com",
  "password": "string",
  "confirm": true,
  "reauthToken": "string"
}
```

Response `204`. Immediate hard delete (FR-06, FR-07).

### 4.4 Preferences

**`PreferencesDto`**

```json
{
  "appearance": "system",
  "timeZone": "America/New_York",
  "dateFormat": "DD/MM/YYYY",
  "timeFormat": "12-hour",
  "muteReminderDue": false,
  "version": 1
}
```

**`PUT /api/preferences`**

```json
{
  "version": 1,
  "appearance": "system",
  "timeZone": "America/New_York",
  "dateFormat": "DD/MM/YYYY",
  "timeFormat": "12-hour",
  "muteReminderDue": false
}
```

Response `200`: `PreferencesDto`. On failure/409 client reverts appearance UI (FR-18).

### 4.5 Categories

**`CategoryDto`**

```json
{
  "id": "uuid",
  "name": "string",
  "version": 1,
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

**`POST /api/categories`:** `{ "name": "string" }` → `201` `CategoryDto`.  
**`PUT /api/categories/:id`:** `{ "version": 1, "name": "string" }` → `200` `CategoryDto`.  
**`DELETE /api/categories/:id`:** `{ "version": 1 }` → `204`; tasks get `categoryId: null`.

### 4.6 Nested task children

**`SubtaskDto` / write**

```json
{
  "id": "uuid|null",
  "title": "string",
  "description": "string|null",
  "completed": false,
  "dueDate": "YYYY-MM-DD|null",
  "dueTime": "HH:mm|null",
  "sortOrder": 0
}
```

**`ChecklistItemDto` / write**

```json
{
  "id": "uuid|null",
  "text": "string",
  "completed": false,
  "sortOrder": 0
}
```

**`ReminderDto`**

```json
{
  "id": "uuid",
  "remindAt": "ISO-8601",
  "offsetFromDueMinutes": 0,
  "status": "pending"
}
```

**Reminder write (create/update task)**

```json
{
  "id": "uuid|null",
  "remindAt": "ISO-8601"
}
```

Server derives `offsetFromDueMinutes`. Omit list or empty → no reminders.

**`RecurrenceDto`**

```json
{
  "frequency": "weekly",
  "interval": 1,
  "weekdays": ["mon", "wed"],
  "endDate": "YYYY-MM-DD|null",
  "seriesId": "uuid",
  "occurrenceKey": "YYYY-MM-DD"
}
```

Write (create/update): client sends `frequency`, `interval` (default 1), `weekdays` (required if weekly), `endDate`. Server assigns `seriesId` / `occurrenceKey` on create/materialize. `null` recurrence = non-recurring.

### 4.7 Task

**`TaskDto`**

```json
{
  "id": "uuid",
  "title": "string",
  "description": "string|null",
  "status": "pending",
  "priority": "medium",
  "categoryId": "uuid|null",
  "categoryName": "string|null",
  "dueDate": "YYYY-MM-DD|null",
  "dueTime": "HH:mm|null",
  "archived": false,
  "recurrence": { "$ref": "RecurrenceDto|null" },
  "subtasks": [],
  "checklistItems": [],
  "reminders": [],
  "version": 1,
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "isOverdue": false,
  "remindersRemovedOnSave": false,
  "remindersRemovedMessage": "string|null"
}
```

`isOverdue` is derived for response (pending, not archived, past cutoff).  
`remindersRemovedOnSave` / message set when FR-37 drops reminders.

**`POST /api/tasks` (nested write — DR-09)**

```json
{
  "title": "string",
  "description": "string|null",
  "status": "pending",
  "priority": "medium",
  "categoryId": "uuid|null",
  "dueDate": "YYYY-MM-DD|null",
  "dueTime": "HH:mm|null",
  "recurrence": {
    "frequency": "daily",
    "interval": 1,
    "weekdays": null,
    "endDate": null
  },
  "subtasks": [],
  "checklistItems": [],
  "reminders": []
}
```

Defaults: omitted `status` → `pending`; omitted `priority` → `medium`. Recurring requires `dueDate`. Response `201`: `TaskDto`.

**`PUT /api/tasks/:id`**

Same fields as create, plus:

```json
{
  "version": 1,
  "editScope": "this",
  "subtasks": [],
  "checklistItems": [],
  "reminders": []
}
```

`editScope` required when task has `recurrence`; ignored for non-recurring. Nested arrays replace the full child sets transactionally (ids null = create; missing prior ids = delete). Response `200`: `TaskDto`.

**`DELETE /api/tasks/:id`**

```json
{
  "version": 1,
  "deleteScope": "this"
}
```

`deleteScope` required when recurring. Response `204`. Applies skip registry / end-date rules (§3.3).

**Actions**

```json
{ "version": 1 }
```

- `POST …/complete` — optional warning is SPA-only (FR-34); API allows complete with incomplete children.
- `POST …/pending` — restores reminders configurability (FR-38).
- `POST …/archive` — only if `status=completed`; sets `archived=true`.
- `POST …/restore` — clears `archived`; status remains `completed`.

### 4.8 Task list query (DR-10, DR-11)

`GET /api/tasks`

| Param | Type | Notes |
| --- | --- | --- |
| `q` | string | Case-insensitive partial on title, description, category name |
| `status` | `pending`/`completed` multi | Repeat param or comma; OR within type |
| `priority` | `high`/`medium`/`low` multi | OR within type |
| `categoryId` | uuid multi | OR; use `categoryId=` empty or `uncategorized=true` for none |
| `due` | `DueFilter` | |
| `dueFrom`/`dueTo` | `YYYY-MM-DD` | When `due=custom` |
| `sort` | `SortField` | Default `due` |
| `order` | `SortOrder` | Default `asc`; null due dates last either direction |
| `archived` | boolean | **Default `false`**. Archive view must pass `true` |

Filter types combine with **AND**. Response:

```json
{
  "items": [ { "$ref": "TaskDto" } ],
  "page": { "total": 0, "limit": 50, "offset": 0 }
}
```

List DTOs may omit heavy nested arrays if `?view=summary`; default **full** for detail consistency — implementers use `view=summary|full` (default `summary` for list, `full` for `GET /api/tasks/:id`).

**`GET /api/tasks/:id`** — `200` full `TaskDto`.

### 4.9 Dashboard

**`GET /api/dashboard`** →

```json
{
  "totalActive": 0,
  "pending": 0,
  "completed": 0,
  "overdue": 0,
  "upcoming": 0,
  "completionPercent": 0
}
```

Formulas per FR-49 / BR-23; archived excluded; 0% when active = 0. Server-side SQL aggregates (not client-only).

### 4.10 Notifications

**`NotificationDto`**

```json
{
  "id": "uuid",
  "type": "reminder_due",
  "taskId": "uuid",
  "title": "string",
  "createdAt": "ISO-8601",
  "readAt": "ISO-8601|null"
}
```

**`GET /api/notifications`** — `{ "items": [ NotificationDto ] }`  
**`PATCH /api/notifications/:id/read`** — `{ "read": true }` → `200` `NotificationDto`  
Mute affects delivery of `reminder_due` only (FR-57).

### 4.11 SSE payloads

Each event: SSE `id: <outbox_id>`, `event: <type>`, `data: <json>`.

| event | data (minimum) |
| --- | --- |
| `task.created` / `task.updated` | `TaskDto` (summary or full; include `id`, `version`) |
| `task.deleted` | `{ "id": "uuid" }` |
| `category.created` / `updated` | `CategoryDto` |
| `category.deleted` | `{ "id": "uuid" }` |
| `preference.updated` | `PreferencesDto` |
| `profile.updated` | `UserDto` |
| `notification.created` | `NotificationDto` |
| `session.expired` | `{ "reason": "inactivity" }` |
| `sync.full_refresh` | `{ "reason": "gap_too_old" }` |

### 4.12 Errors

#### 4.12.1 Standard envelope

```json
{
  "code": "VALIDATION_FAILED",
  "message": "Actionable message without secrets",
  "fields": [
    { "field": "title", "code": "REQUIRED", "message": "Title is required" }
  ]
}
```

Stable codes (DR-22) include: `VALIDATION_FAILED`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VERSION_CONFLICT`, `RATE_LIMITED`, `CSRF_INVALID`, `BUSINESS_RULE`.

#### 4.12.2 Version conflict (409)

```json
{
  "code": "VERSION_CONFLICT",
  "message": "This record changed. Review the latest version and retry.",
  "latest": { }
}
```

`latest` is the current `TaskDto`, `CategoryDto`, `PreferencesDto`, or `UserDto` as applicable.

---

## 5. Related decisions (DR-09+)

| ID | Decision in this plan |
| --- | --- |
| DR-09 | Nested transactional task write for subtasks/checklists/reminders (§4.7) |
| DR-10 | Query grammar (§4.8) |
| DR-11 | `archived` defaults false; archive view requires `true` |
| DR-12 | Notifications list + mark-read (§4.10) |
| DR-13 | Multipart upload through API with CSRF |
| DR-14 | UI IA: Auth, List, Calendar, Dashboard, Archive, Profile, Preferences, Shell |
| DR-15 | Appearance revert + 409 conflict review/retry UX |
| DR-16 | Worker tick 15 s; reclaim `running` > 5 min when still idempotent |
| DR-17 | Case-insensitive search in the application read model. SQLite has no `pg_trgm`; owner/archive/due/status/priority/category indexes remain |
| DR-18 | Unique `(owner_id, lower(trim(name)))` on categories |
| DR-19 | Prod encryption checklist in deploy docs (Step 5) |
| DR-20 | `SameSite=Lax` |
| DR-21 | Browser matrix verified in Step 7 |
| DR-22 | Stable error `code` values (§4.12) |
| DR-23 | Informational — architecture deferred detail by design |
| DR-24 | AC→test map §8; Step 7 evidence |
| DR-25 | Out-of-scope unchanged |

### 5.1 Session activity allowlist (security)

**Counts:** register/login flows as applicable; authenticated user-initiated REST that loads or mutates data because of navigation or explicit user action (task/category/profile/preferences/notifications reads and writes, dashboard, auth/me when user-driven).

**Does not count:** SSE connect/reconnect; SSE heartbeats; outbox publisher polls; worker traffic; any keep-alive.

### 5.2 UI IA (DR-14)

| Module | Jobs |
| --- | --- |
| Auth | Register, sign-in, reset, email-change confirm |
| Tasks list | Search/filter/sort; CRUD; complete; archive entry |
| Calendar | Month/week; Monday start; day create pre-fills due date |
| Dashboard | Counts FR-49; actions FR-48 |
| Archive | Search/filter/sort archived only; restore |
| Profile | Display name, picture, email-change, account delete |
| Preferences | Appearance radios; TZ; date/time formats; mute reminder |
| Shell | Theme ≤200 ms; SSE; network banner; session expiry → sign-in; conflict UI |

---

## 6. Work units

| ID | Work unit | Depends on | Traces | Done when |
| --- | --- | --- | --- | --- |
| WU-00 | This plan approved and on disk | Human approval | DR-01–25 | `04-impl-plan.md` present |
| WU-01 | Compose + monorepo scaffold | WU-00 | AD-01, AD-10 | Stack healthy |
| WU-02 | Schema/migrations including `series_skipped_occurrences`, versions, outbox, jobs | WU-01 | §3.3, architecture §6 | Migrate clean |
| WU-03 | Auth, sessions, CSRF, rate limits, activity taxonomy | WU-02 | FR-01–04, DR-07 | Auth tests green |
| WU-04 | Auth-only mail reset + email-change | WU-03 | FR-01, FR-05, DR-08 | SMTP path verified |
| WU-05 | Categories CRUD + uniqueness | WU-03 | FR-20–21, DR-18 | API tests |
| WU-06 | Tasks nested CRUD; version on PUT/DELETE/actions; archive/restore | WU-05 | FR-22–28, FR-50–52, DR-02 | API tests |
| WU-07 | Subtasks, checklists, reorder | WU-06 | FR-29–34 | API tests |
| WU-08 | Reminders + reschedule messaging | WU-06 | FR-35–38, DR-04 | API tests |
| WU-09 | Recurrence scopes + skip registry + materialize | WU-08 | FR-39–41, DR-03 | Unit + job tests |
| WU-10 | Search/filter/sort/archive query | WU-06 | FR-43–46, FR-51, DR-10/11/17 | Query tests |
| WU-11 | Dashboard aggregates | WU-06 | FR-49 | Aggregate tests |
| WU-12 | Preferences + appearance API | WU-03 | FR-08–19 | Versioned PUT |
| WU-13 | Profile, picture, account delete | WU-04 | FR-05–07, DR-13 | Upload + delete tests |
| WU-14 | Notification APIs + reminder/overdue jobs | WU-08, WU-09 | FR-57, DR-12/16 | Idempotent jobs |
| WU-15 | SSE publisher + replay + full_refresh | WU-06, WU-12 | FR-58, NFR-08, DR-06 | Sync harness |
| WU-16 | SPA shell: theme, SSE client, network banner, session expiry | WU-03, WU-12, WU-15 | FR-16, FR-60, NFR-07 | Manual + unit |
| WU-17 | SPA auth, profile, preferences | WU-04, WU-13, WU-16 | AC-09, AC-12–17 | UI flows |
| WU-18 | SPA list + archive | WU-10, WU-16 | AC-01, AC-05, AC-08 | UI flows |
| WU-19 | SPA calendar + dashboard | WU-11, WU-16 | AC-06, AC-07, FR-48 | UI flows |
| WU-20 | SPA task detail: scopes, reminders, FR-34, conflict UX | WU-07–09, WU-16 | AC-03, AC-04, FR-59 | UI flows |
| WU-21 | WCAG 2.2 AA + responsive ≥320px | WU-17–20 | NFR-04, FR-61–62 | A11y checklist |
| WU-22 | Perf: 1,000 tasks; list/search/save p95 ≤2 s; sync ≤5 s | WU-10, WU-15 | NFR-05/06/08 | Perf report |
| WU-23 | Deploy docs: prod encryption checklist | WU-01 | NFR-01, DR-19 | Docs section |

---

## 7. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Deleted occurrence regenerates | `series_skipped_occurrences` + end-date clamp; tests in WU-09 |
| DELETE/action without version | Contract §3.2; reject missing version with 422 |
| SSE gaps / lost events | Transactional outbox; id-based replay; `sync.full_refresh` (§3.6); WU-15 tests |
| Session immortal via SSE | Activity deny-list §5.1; WU-03 tests |
| CSRF missed on upload | Multipart still requires CSRF; WU-13 test |
| Search/perf at 1k tasks | Application filter + SQLite indexes; WU-22 measurement still deferred |
| TZ/overdue errors | Civil date model §3.5; shared domain helper tests |

---

## 8. AC-01–AC-17 test mapping

| AC | Requirements | Work units | Test cases (minimum) |
| --- | --- | --- | --- |
| AC-01 | FR-22, FR-24, FR-25, BR-01 | WU-06, WU-18, WU-20 | Create/view/edit/delete task; toggle completed↔pending; confirm delete; version on DELETE |
| AC-02 | FR-21, FR-22, FR-26, BR-03 | WU-06, WU-18 | Description, due date/time, priority H/M/L, optional category |
| AC-03 | FR-29–FR-34 | WU-07, WU-20 | Subtasks + checklists separate; one level; reorder retained; complete parent warning SPA; parent status independent |
| AC-04 | FR-35, FR-37, FR-39–41, BR-19, BR-20 | WU-08, WU-09, WU-14, WU-20 | ≤5 reminders; reschedule drops non-future + message; recurrence patterns; materialize not gated on complete; edit/delete scopes; **deleted occurrence not regenerated** |
| AC-05 | FR-43–46, BR-14, BR-15 | WU-10, WU-18 | Search title/description/category only; AND/OR filters; sort defaults and nulls-last; archived excluded from default |
| AC-06 | FR-42, FR-47, BR-24 | WU-18, WU-19 | List view; calendar month/week Monday start; dated tasks only |
| AC-07 | FR-28, FR-49, BR-04, BR-23 | WU-11, WU-19 | Dashboard counts; overdue subset of pending; upcoming 7 days; 0% when active 0 |
| AC-08 | FR-50–52, BR-01 | WU-06, WU-18 | Archive completed only; archive view isolated; restore clears flag keeps completed |
| AC-09 | FR-05, FR-08–10 | WU-12, WU-13, WU-17 | Profile fields; picture limits; preferences TZ/date/time; mute reminder only |
| AC-10 | FR-53–57, BR-21 | WU-14, WU-16–20 | Success/failure feedback; validation field+summary; in-app reminder+overdue once; no secrets in errors |
| AC-11 | FR-02, FR-58, FR-61, NFR-01/03/06/08 | WU-03, WU-15, WU-21, WU-22 | Ownership; TLS/Compose; SSE ≤5 s; responsive browsers scope |
| AC-12 | FR-13, BR-11 | WU-12, WU-17 | New user appearance `system` |
| AC-13 | FR-16, NFR-07 | WU-16, WU-17 | Theme applies ≤200 ms without reload |
| AC-14 | FR-17 | WU-12, WU-15, WU-17 | Appearance persisted; other device via SSE |
| AC-15 | FR-14, BR-12 | WU-16, WU-17 | `system` follows OS `prefers-color-scheme` live |
| AC-16 | FR-19, NFR-04, NFR-10 | WU-21 | Contrast/focus/radios AA in all three modes |
| AC-17 | FR-18, BR-13 | WU-12, WU-17 | Failed appearance save reverts UI + error; stored value unchanged |

### 8.1 Cross-cutting verification

| Layer | Scope |
| --- | --- |
| Unit | Overdue cutoff; recurrence clamp; skip registry; reminder offsets; filter AND/OR; dashboard math; theme resolve; activity taxonomy |
| API | CSRF; ownership; version on PUT/DELETE/actions; 409 shape; query defaults; nested writes |
| Worker | Idempotent jobs; no regenerate of skipped keys |
| E2E | Register→CRUD→archive→restore; reset password; appearance sync; calendar pre-fill; conflict retry |
| Perf | Architecture §8.3 |
| A11y | WCAG 2.2 AA checklist |
| Step 7 | `07-verify-report.md` reuses this matrix; DR-21 browser evidence |

---

## 9. UI / UX planning notes (non-code)

| Topic | Plan |
| --- | --- |
| Complete-parent warning | Modal before `POST …/complete` when incomplete children; user may proceed (FR-34) |
| Recurrence scope chooser | Edit/delete: This occurrence / This and future |
| Conflict UI | Show `latest` from 409; review; retry with new version |
| Appearance failure | Revert radios to last saved; toast/error (FR-18) |
| Network unavailable | Banner; no offline mode (FR-60) |
| Session expiry | On 401 or `session.expired` → sign-in |

---

## 10. Design findings tracker (all 25)

| ID | Sev | Resolution phase | Plan status | Where addressed |
| --- | --- | --- | --- | --- |
| DR-01 | High | Step 4 required | **Resolved** | §3.1, §4 |
| DR-02 | High | Step 4 required | **Resolved** | §3.2, §4.12.2 |
| DR-03 | High | Step 4 required | **Resolved** | §3.3 |
| DR-04 | High | Step 4 required | **Resolved** | §3.4 |
| DR-05 | High | Step 4 required | **Resolved** | §3.5 |
| DR-06 | High | Step 4 required | **Resolved** | §3.6 |
| DR-07 | High | Step 4 required | **Resolved** | §3.7 |
| DR-08 | High | Step 4 required | **Resolved** | §3.8 |
| DR-09 | Med | Step 4 | **Resolved** | §4.7, §5 |
| DR-10 | Med | Step 4 | **Resolved** | §4.8 |
| DR-11 | Med | Step 4 | **Resolved** | §4.8 |
| DR-12 | Med | Step 4 | **Resolved** | §4.10 |
| DR-13 | Med | Step 4 | **Resolved** | §4.3, §5 |
| DR-14 | Med | Step 4 | **Resolved** | §5.2 |
| DR-15 | Med | Step 4 | **Resolved** | §5, §9 |
| DR-16 | Med | Step 4 | **Resolved** | §5 |
| DR-17 | Med | Step 4 | **Resolved** | §5 |
| DR-18 | Med | Step 4 | **Resolved** | §5 |
| DR-19 | Low | Step 5 | **Tracked** | WU-23 |
| DR-20 | Low | Step 4 | **Resolved** | §3.7 |
| DR-21 | Low | Step 7 | **Tracked** | §8.1 |
| DR-22 | Low | Step 4 | **Resolved** | §4.12 |
| DR-23 | Info | Track | **Tracked** | Awareness only |
| DR-24 | Info | Step 4 / 7 | **Resolved** (map) / Step 7 evidence | §8 |
| DR-25 | Info | Track | **Tracked** | §2 out-of-scope |

**Counts:** Resolved at planning **21** · Tracked for later phase **4** (DR-19, DR-21, DR-23, DR-25) · Blockers remaining for Step 5 from DR-01–08: **0**.

---

## 11. Explicit non-goals

- No application code in Step 4  
- No modifications to `01-requirements.md` or `02-architecture.md`  
- No commit or push from this step  
- No Step 5 until explicit human instruction  
- No hooks enablement/changes (deferred)  
- No expansion of product email, collaboration, attachments, or other §4.2 exclusions  

---

## 12. Approval record

| Item | Value |
| --- | --- |
| Prior proposal | Chat Step 4 implementation-plan proposal |
| Human decision | Approve with minor edits (DELETE/action version; recurrence anti-regen; reliable SSE replay; complete DTOs; AC-01–17 mapping; all 25 findings; DR-01–08 resolved at plan level) |
| Document | `04-impl-plan.md` (this file) |
| Baselines | Preserved |
| Hooks | Deferred |
| Git | No commit or push |
| Step 5 | Not started — awaits explicit human instruction |

| Gate | Status |
| --- | --- |
| Write `04-impl-plan.md` | Done on approval |
| DR-01–DR-08 planning resolution | Done |
| Preserve baselines | In force |
| Start Step 5 | Blocked until human instructs |
| Commit / push | Not performed |

---

## 13. Change history

| Date | Change | Approval |
| --- | --- | --- |
| 2026-11-29 | Initial Step 4 plan. Database is PostgreSQL. DR-17 selects `pg_trgm`. | Human approval recorded in §12 |
| 2026-11-29 | Persistence changed to SQLite through Node.js `node:sqlite`. File is created on startup and migrations run automatically. Search no longer depends on `pg_trgm`. Security controls (Argon2id, CSRF, sessions, ownership, hashed tokens, rate limits) are unchanged. | Human approved the PostgreSQL → SQLite switch in the same turn as this update |
