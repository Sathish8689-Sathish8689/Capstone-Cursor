# Task Management Application — Design Review

| Field | Value |
| --- | --- |
| Project | Task Management Application |
| SDLC phase | Step 3 — Design Review |
| Status | Approved — Conditional Pass |
| Review date | 2026-11-29 |
| Approval date | 2026-11-29 |
| Approved by | Human reviewer |
| Baselines | Approved `01-requirements.md` (R1–R14); approved `02-architecture.md` (V1–V13) |
| Reviewer role | Technical Design Reviewer (`03-design-reviewer`) |
| Verdict | Conditional Pass — retain; DR-01–DR-08 must be resolved in Step 4 before implementation |
| Next phase | Implementation Planning (`04-impl-plan.md`) — not started |

This document critiques design readiness against the approved baselines. It does not rewrite `01-requirements.md` or `02-architecture.md`.

---

## 1. Executive summary

| Item | Result |
| --- | --- |
| Requirements ↔ architecture consistency | Pass — R13–R14 and architecture §13–§15 match |
| Architecture coverage of FR/NFR/BR/AC | Pass at architecture granularity |
| Detailed design readiness (API contracts, UI IA, schemas) | Incomplete by design (architecture §16) |
| Overall Step 3 verdict | **Conditional Pass** — High findings DR-01–DR-08 must be resolved in Step 4 before implementation; no baseline rewrite required |

**Finding counts:** Blocker 0 · High 8 · Medium 10 · Low 4 · Info 3 (25 total)

**Implementation gate:** Coding (Step 5) must not start until Step 4 closes DR-01 through DR-08 with recorded decisions. DR-09–DR-25 are tracked with resolution phases below and may be closed in Step 4 or later phases as assigned.

---

## 2. Review scope

### 2.1 Reviewed

- Functional, non-functional, and business-rule baselines (FR-01–FR-62, NFR-01–NFR-10, BR-01–BR-25, AC-01–AC-17)
- Architecture stack, containers, data model, security, SSE/outbox, jobs, appearance, deployment, and traceability

### 2.2 Out of scope for this artifact

- Writing application code or OpenAPI files
- Rewriting approved baselines
- Step 4 work breakdown (`04-impl-plan.md`)
- Commit / push

---

## 3. Alignment check — requirements ↔ architecture

| Check | Result | Evidence |
| --- | --- | --- |
| Auth-only transactional email (R13) | Aligned | requirements §4.1/§4.2, FR-01, FR-05, FR-57; architecture §7.6, AD-13 |
| User-initiated session activity (R14) | Aligned | FR-04, NFR-09; architecture §7.5, AD-08 |
| Archive ≠ status (R1) | Aligned | FR-25, FR-50, FR-52, BR-01; schema `archived` boolean |
| Recurrence requires due date (R2) | Aligned | FR-23, FR-39, BR-19; architecture §6.6 |
| Reschedule drops non-future reminders (R3) | Aligned | FR-37, BR-20; architecture §5.5 |
| In-app notify reminder + overdue-once; mute reminder only (R4) | Aligned | FR-57, BR-21; architecture §9 |
| Immediate account delete (R5) | Aligned | FR-07, BR-22; architecture §6.8 |
| Query/dashboard/Monday/defaults (R6–R12) | Aligned | architecture §6.2, §6.4, §6.9, §8.3 |
| Open conflicts / inferences | None recorded in requirements §9 |

No baseline defect found that requires changing `01-requirements.md` or `02-architecture.md` before Step 4.

---

## 4. Domain design review

| Area | Baseline status | Design-gap note |
| --- | --- | --- |
| Task aggregate (FR-22–FR-28) | Covered | Nested write model for subtasks/checklists/reminders not contracted |
| Category (FR-20–FR-21) | Covered | Case-insensitive uniqueness collation/normalization not specified |
| Subtasks / checklists (FR-29–FR-34) | Covered | Reorder API unset; complete-parent warning is SPA-only (correct per architecture §11) |
| Reminders (FR-35–FR-38) | Covered | Absolute `remind_at` vs offset storage for series copy (architecture §6.6) needs one rule |
| Recurrence (FR-39–FR-41) | Covered | Series split / `occurrence_key` / soft vs hard delete still ambiguous at API level |
| Overdue / dashboard (FR-28, FR-49) | Covered | Server vs client derivation for list badges and dashboard counts not chosen |
| Archive (FR-50–FR-52) | Covered | Archive view query surface needs explicit endpoints or query flag |
| Preferences / appearance (FR-08–FR-19) | Covered | Optimistic apply + revert path specified; error payload shape not |

Domain invariants in baselines are consistent. Remaining work is **contract-level**, not requirement change.

---

## 5. API design gaps

Architecture defines behavior and containers; it does not define REST paths, DTOs, query strings, or SSE payload schemas (architecture §16).

| Gap | Why it matters | Trace |
| --- | --- | --- |
| Auth route set (register/login/logout/reset/confirm/email-change) | Implementation cannot start without contract | FR-01, FR-05 |
| CSRF bootstrap (how client obtains synchronizer token) | Cookie session + CSRF is AD-05; delivery unspecified | AD-05, architecture §7.2 |
| Versioned PUT body + 409 body shape | FR-59 client retry depends on latest entity shape | FR-59, architecture §5.2, AD-14 |
| Task create/update nesting vs child resources | Affects transactions, versions, validation | FR-22, FR-29–FR-35 |
| Search/filter/sort query grammar | AND/OR and due-date filter enums must be exact | FR-43–FR-46, BR-14, BR-15 |
| Archive list vs `archived=` flag | Wrong default risks exposing archived in main list | FR-46, FR-51 |
| SSE event type catalog + payload fields | Multi-device sync and theme apply | FR-58, architecture §8.2 |
| Notification list/read APIs | In-app delivery needs read model | FR-57 |
| Profile picture upload (multipart vs presign) | MinIO boundary | FR-05, architecture §7.4 |
| Error envelope (field + form summary) | FR-54/FR-55 UX | FR-54–FR-56 |

---

## 6. UI / UX design gaps

| Gap | Why it matters | Trace |
| --- | --- | --- |
| Information architecture (nav: list, calendar, dashboard, archive, profile, preferences) | Feature modules named; screen map missing | FR-42–FR-52; architecture §2 (feature modules), §11 |
| Appearance radio + System Default OS listener | Behavior specified; component states/error UX not | FR-11–FR-19, NFR-07; architecture §4 |
| Complete-parent warning dialog | Required before allowing complete | FR-34; architecture §11 |
| Recurrence edit/delete scope chooser | Edit one vs future; delete one vs future | FR-24, FR-41; architecture §6.6 |
| Conflict (409) review/retry UI | No silent overwrite | FR-59; architecture §5.2 |
| Network-unavailable banner | No offline mode | FR-60; architecture §11 |
| WCAG 2.2 AA acceptance evidence plan | NFR stated; test matrix not designed | NFR-04, NFR-10; architecture §11 |
| Responsive breakpoints from 320px | Constraint only | FR-61, FR-62 |

---

## 7. Security and sync risks

| Risk | Severity driver | Mitigation expected in Step 4 |
| --- | --- | --- |
| Activity taxonomy mis-implemented (SSE counted as activity) | Session never expires | Explicit middleware allow/deny list per architecture §7.5 |
| CSRF missing on multipart upload | Session CSRF on picture upload | CSRF on all mutating methods including upload (architecture §7.2) |
| Auth email token plaintext in DB/logs | Violates NFR-02 | Hash at rest; redact logs (architecture §7.6) |
| Outbox not same transaction as domain write | Lost SSE events | Transactional outbox rule (architecture §8.2) |
| `Last-Event-ID` retention / “gap too old” undefined | Sync holes or heavy full refresh | Define retention + full-refresh trigger |
| Presigned MinIO URLs overlong or public bucket | PII exposure | Controlled URLs (architecture §7.4) |
| Rate-limit keys incomplete | Abuse on reset/email-change | Implement architecture §7.3 table |

---

## 8. Data and performance risks

| Risk | Trace | Note |
| --- | --- | --- |
| Search index choice (trigram vs FTS) left open | FR-43, NFR-06; architecture §6.3 | Pick one in Step 4; measure per architecture §8.3 |
| Dashboard full-scan at 1,000 tasks | FR-49, NFR-05, NFR-06 | Prefer SQL aggregates with same indexes as list |
| Worker cadence vs ≤5 s visibility | NFR-08; architecture §8 | Job tick + outbox poll SLOs needed |
| Nulls-last due sort | FR-45, BR-15; architecture §6.3 | Index `(owner_id, archived, due_at ASC NULLS LAST)` — verify ORM |
| Date-only due_at representation | FR-09, FR-28, BR-05 | Store instant vs civil date + TZ rule must be single |

---

## 9. Findings

Resolution phase legend:

| Phase | Meaning |
| --- | --- |
| Step 4 (required before impl) | Must be closed in Implementation Planning with a recorded decision before Step 5 coding |
| Step 4 | Address in `04-impl-plan.md` / detailed design during planning |
| Step 5 | Resolve during implementation against the Step 4 plan |
| Step 7 | Verify / evidence during verification |
| Track | Informational; no separate close action beyond awareness |

| ID | Sev | Area | Finding | Recommendation | Trace | Resolution phase |
| --- | --- | --- | --- | --- | --- | --- |
| DR-01 | High | API | No REST/OpenAPI contracts | Step 4 produce endpoint + DTO catalog before coding | FR-01–FR-62; architecture §16 | Step 4 (required before impl) |
| DR-02 | High | API | Version/409 conflict response shape undefined | Specify `version` field, 409 body with latest aggregate, client retry rules | FR-59; architecture §5.2; AD-14 | Step 4 (required before impl) |
| DR-03 | High | Domain/API | Recurrence edit/delete soft-remove/hard-delete and series-split mechanics underspecified | Decide occurrence tombstone vs delete; document `series_id` split algorithm | FR-24, FR-40, FR-41; architecture §6.6 | Step 4 (required before impl) |
| DR-04 | High | Domain/API | Reminder storage for recurrence copy (absolute vs offset) ambiguous | Persist offsets or derive on materialize; one rule for FR-40 | FR-40; architecture §6.6, §6.7 | Step 4 (required before impl) |
| DR-05 | High | API/UI | `due_at` date-only vs datetime wire format unset | Single representation + TZ end-of-day rule in API and UI | FR-09, FR-28, BR-05 | Step 4 (required before impl) |
| DR-06 | High | Sync | Outbox retention / gap-too-old / full-refresh policy unset | Define TTL, replay window, client refresh triggers | FR-58, NFR-08; architecture §8.2 | Step 4 (required before impl) |
| DR-07 | High | Security | CSRF token bootstrap path unset | Document cookie/header bootstrap for SPA | AD-05; architecture §7.2 | Step 4 (required before impl) |
| DR-08 | High | Security | Auth token TTL and link format unset | Set expiry, one-time use, hashing, rate limits | FR-01, FR-05; architecture §7.3, §7.6; NFR-02 | Step 4 (required before impl) |
| DR-09 | Med | API | Task nested vs child-resource writes unset | Prefer transactional nested write for create/update of subtasks/checklists/reminders | FR-22, FR-29–FR-35 | Step 4 |
| DR-10 | Med | API | Search/filter/sort query contract missing | Enumerate params; AND across types; OR within type | FR-43–FR-46, BR-14, BR-15 | Step 4 |
| DR-11 | Med | API | Archive view API shape missing | Dedicated route or required `archived=true` defaulting false | FR-51, FR-46 | Step 4 |
| DR-12 | Med | API | Notification read-model APIs missing | List + mark read; mute affects delivery only | FR-57, BR-21; architecture §9 | Step 4 |
| DR-13 | Med | API | Profile image upload protocol missing | Multipart to API or presign; validate type/size | FR-05; architecture §7.4 | Step 4 |
| DR-14 | Med | UI | Screen IA / primary flows not documented | Step 4 IA: auth, list, calendar, dashboard, archive, profile, preferences | FR-42–FR-52; architecture §2, §11 | Step 4 |
| DR-15 | Med | UI | Conflict and appearance-failure UX not wireframed | Specify revert + messaging for FR-18 and FR-59 | FR-18, FR-59; architecture §4, §5.3 | Step 4 |
| DR-16 | Med | Jobs | Worker schedule and reclaim of stale `running` jobs unset | Tick interval + reclaim policy per architecture §9 | FR-40, FR-57; AD-09; architecture §9 | Step 4 |
| DR-17 | Med | Perf | Search technology choice open | Choose trigram or FTS; add architecture §8.3 perf tests | FR-43, NFR-05, NFR-06; architecture §6.3, §8.3 | Step 4 |
| DR-18 | Med | Data | Category case-insensitive uniqueness mechanism unset | citext / normalized column / unique index | FR-20; architecture §6.5 | Step 4 |
| DR-19 | Low | Deploy | Local Compose encryption optional — production required | Checklist in deploy docs | NFR-01; architecture §7.7, §10 | Step 5 |
| DR-20 | Low | Session | SameSite Lax vs Strict deferred | Default Lax unless SPA cross-site needs otherwise | architecture §7.2 | Step 4 |
| DR-21 | Low | UI | Browser QA matrix (last two majors) not listed | Add to verify plan | FR-61; requirements R12; architecture §8.3 | Step 7 |
| DR-22 | Low | API | Error code taxonomy vs message-only | Prefer stable error codes for field/form summary | FR-54, FR-55 | Step 4 |
| DR-23 | Info | Process | Architecture correctly deferred detailed design | Step 3 findings feed Step 4; not baseline defects | architecture §16 | Track |
| DR-24 | Info | Trace | AC-01–AC-17 mapped in architecture §13.4 | Maintain AC→test mapping in Step 4 and Step 7 | architecture §13.4; requirements §8 | Step 4 / Step 7 |
| DR-25 | Info | Scope | Out-of-scope items remain excluded | Do not expand in Step 4 without requirements change | requirements §4.2 | Track |

### 9.1 Mandatory Step 4 close-out (DR-01–DR-08)

| ID | Decision artifact expected in Step 4 |
| --- | --- |
| DR-01 | Endpoint + DTO catalog (or OpenAPI draft) covering auth, tasks, categories, preferences, profile, notifications, SSE |
| DR-02 | Version field rules; 409 response schema; client review/retry behavior |
| DR-03 | Occurrence delete semantics; series-split algorithm; `occurrence_key` uniqueness |
| DR-04 | Reminder offset vs absolute storage for recurrence materialize |
| DR-05 | Wire format and storage for date-only vs datetime `due_at`; end-of-day TZ rule |
| DR-06 | Outbox retention, replay window, gap-too-old → full refresh |
| DR-07 | CSRF bootstrap for SPA (obtain + send on mutations including upload) |
| DR-08 | Auth email token TTL, one-time use, link format, hashing, rate limits |

**Gate:** Step 5 Implementation must not begin until these eight findings are marked resolved in the Step 4 plan (or an approved addendum).

---

## 10. Open design decisions for Implementation Planning

Step 4 must answer (includes DR-01–DR-08 and related Medium items):

1. **API catalog (DR-01):** Full REST/SSE surface and DTOs.
2. **Conflict protocol (DR-02):** Version + 409 + retry UX.
3. **Recurrence persistence (DR-03):** Tombstone vs hard delete; series split fields.
4. **Reminder offsets (DR-04):** Stored offsets vs absolute times + recompute.
5. **Civil date model (DR-05):** How date-only due dates are stored and compared in user TZ.
6. **SSE replay (DR-06):** Outbox retention and full-refresh threshold.
7. **CSRF bootstrap (DR-07):** Endpoint or cookie pattern for SPA.
8. **Auth mail (DR-08):** Token TTL, URL shape, SMTP failure UX.
9. **API style (DR-09):** Nested task document vs separate child resources.
10. **Search engine (DR-17):** Trigram vs FTS.
11. **Dashboard metrics:** Server aggregate endpoint vs client-side from list (perf; FR-49, NFR-06).
12. **Upload (DR-13):** Proxy-through-API vs presigned MinIO.

---

## 11. Recommended detailed-design outlines (inputs to Step 4 — not baselines)

### 11.1 API sketch (outline only)

| Area | Suggested surface |
| --- | --- |
| Auth | `POST /auth/register`, `/login`, `/logout`, `/password-reset/*`, `/email-change/*` |
| Session/CSRF | `GET /auth/csrf` or bootstrap on login response |
| Tasks | CRUD + complete/archive/restore; query: search, filters, sort, archived |
| Categories | CRUD |
| Preferences | GET/PUT versioned |
| Profile | GET/PUT; picture upload |
| Notifications | GET; PATCH read |
| SSE | `GET /sse` with `Last-Event-ID` |
| Errors | `{ code, message, fields[] }`; `409` includes latest entity + version |

### 11.2 UI IA outline

| Module | Primary jobs |
| --- | --- |
| Auth | Register, sign-in, reset, email-change confirm |
| Tasks list | Search/filter/sort; CRUD; complete; archive entry points |
| Calendar | Month/week Monday-start; day create pre-fill |
| Dashboard | Counts per FR-49; actions per FR-48 |
| Archive | Search/filter/sort archived only; restore |
| Profile | Display name, picture, email-change |
| Preferences | Appearance radios; TZ; date/time formats; mute reminder |
| Shell | Theme apply ≤200 ms; SSE; network banner; session expiry → sign-in |

---

## 12. Traceability residual risk

| Set | Residual risk |
| --- | --- |
| FR/NFR/BR/AC | Low at architecture level; **medium** until API/UI contracts exist (DR-01+) |
| Security (CSRF, activity, tokens) | Medium until DR-07, DR-08, and activity middleware specified |
| Sync ≤5 s | Medium until DR-06 and worker/outbox SLOs set |
| Recurrence correctness | High until DR-03 and DR-04 decided |
| Appearance AC-12–AC-17 | Low if architecture §4 implemented as written |

AC mapping remains as in requirements §8 and architecture §13.4. No AC is uncovered at architecture granularity; residual risk is contract and test detail.

---

## 13. Approval record and gates

| Item | Value |
| --- | --- |
| Prior proposal | Chat Step 3 design-review proposal |
| Human decision | Approve with minor edits — Conditional Pass; track all 25 findings with resolution phases; DR-01–DR-08 required in Step 4 before implementation |
| Document | `03-design-review.md` (this file) |
| Baselines | `01-requirements.md` and `02-architecture.md` preserved — not modified |
| Step 4 | Not started — awaits explicit human instruction |
| Git | No commit or push from this step |

| Gate | Status |
| --- | --- |
| Write `03-design-review.md` | Done on approval |
| Preserve baselines | In force |
| Resolve DR-01–DR-08 in Step 4 before Step 5 | Required |
| Start Step 4 | Blocked until human instructs |
| Commit / push | Not performed |

---

## 14. Change history

| Date | Change | Approval |
| --- | --- | --- |
| 2026-11-29 | Conditional Pass against the PostgreSQL architecture. Findings DR-01–DR-25 recorded. Baselines were not rewritten by this review. | Human approval recorded in §13 |
| 2026-11-29 | Approved architecture change AD-16 replaces PostgreSQL with SQLite (`node:sqlite`). DR-17's trigram recommendation cannot be implemented in SQLite; search semantics stay in the application read model, with SQLite indexes for owner, archive, due date, status, priority, and category. DR-18 case-insensitive category uniqueness is an expression unique index on `LOWER(name)`. No functional requirement or security control is removed. | Human approved the persistence switch and the update of this design artifact |
