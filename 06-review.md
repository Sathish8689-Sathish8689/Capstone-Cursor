# Task Management Application — Step 6 Review

| Field | Value |
| --- | --- |
| Project | Task Management Application |
| SDLC phase | Step 6 — Review |
| Document | `06-review.md` (AGENTS.md Step 6 artifact) |
| Review date | 2026-11-29 |
| Remediation date | 2026-11-29 |
| Reviewers | `06-code-reviewer`, `06-security-auditor` (readonly) |
| Baselines | `01-requirements.md`, `02-architecture.md` (incl. AD-16 / §18), `03-design-review.md`, `04-impl-plan.md`, `05-implementation-report.md` |
| Status | **Must-fix remediated** — awaiting human approval before commit/push or Step 7 |
| Verdict | **Pass with remaining should-fix / nice-to-have** |

Supersedes the interim `code-review.md` filename (aligned to AGENTS.md).

---

## 1. Executive summary

Implementation under Path-1 largely matches the approved plan and AD-16 SQLite architecture: shared `node:sqlite` driver, ownership scoping, CSRF on authenticated mutations, Argon2id, versioned mutations, recurrence this-and-future (incl. documented `LIVE_PASS`), and SSE/worker wiring.

**Must-fix items CR-01/SEC-01 and SEC-02 were fixed on 2026-11-29** with targeted regression tests (API suite: 7 passing). Remaining open items are should-fix / nice-to-have and documented verification deferrals.

**Not started:** commit, push, Step 7 Verify.

---

## 2. Must-fix remediation

### CR-01 / SEC-01 — Session activity refresh — **FIXED**

| Field | Value |
| --- | --- |
| Severity | must-fix → **resolved** |
| Root cause | Nest middleware ran before guards; `SessionActivityMiddleware` required `req.user` which `SessionGuard` set later, so `lastActivityAt` never refreshed after login. |
| Fix | Activity bump moved into `SessionGuard` after successful auth via `touchSessionActivity` (`apps/api/src/auth/session-activity.ts`, `session.guard.ts`). Broken middleware removed from `app.module.ts` and deleted. Domain taxonomy still denies SSE / health / OPTIONS / HEAD. |
| Tests | `apps/api/src/test/session-activity.test.ts` — REST allowlist bumps; SSE/health/OPTIONS do not. |
| Trace | FR-04, NFR-09, AD-08, WU-03 |

### SEC-02 — ConsoleMailer token logging — **FIXED**

| Field | Value |
| --- | --- |
| Severity | must-fix → **resolved** |
| Root cause | `ConsoleMailer` logged `message.text` at debug (bodies can contain raw reset/email-change tokens). |
| Fix | Log recipient + subject only (`apps/api/src/mail/console.mailer.ts`). No body/debug dump. |
| Tests | `apps/api/src/test/console-mailer.test.ts` — asserts raw token never appears in log lines. |
| Trace | NFR-02, FR-54, architecture §7.6 |

### Verification evidence (this remediation)

| Check | Result |
| --- | --- |
| `npm run test -w @task-management/api` | **7/7 pass** (error-envelope + session-activity + console-mailer) |
| `npm run test -w @task-management/domain` | **21/21 pass** |
| `npm run typecheck -w @task-management/api` | **pass** |
| User SQLite data / migrations | Untouched (no schema change; no DB wipe) |

---

## 3. Remaining should-fix findings (open)

These were **not** changed in the must-fix remediation. Track for a later fix pass or Step 7 as noted.

| ID | Title | Trace | Recommendation |
| --- | --- | --- | --- |
| CR-02 | Feature modules still gate on `DATABASE_URL` while Path-1/AD-16 prefer `SQLITE_PATH` | AD-16, WU-02 | Align gating / error copy with SQLite always-on |
| CR-03 | Task list loads full owner dataset then filters in memory | FR-43–46, NFR-05/06, WU-10/22 | Push cheap predicates to SQL; page; measure WU-22 |
| CR-04 | Automated coverage below WU done-whens (integration/E2E deferred) | WU-03–15, DR-24 | Expand integration tests in Step 7 |
| CR-05 | Stale Postgres guidance in `docs/perf-validation-deferred.md` | AD-16, WU-22 | Rewrite for SQLite seed + measurement |
| CR-06 | Auth mail / storage production paths unverified (ConsoleMailer, local disk) | FR-01/05, NFR-01, WU-04/13 | Exercise SMTP/MinIO when available; do not claim AC mail/TLS complete early |
| SEC-03 | Auth rate limiting incomplete vs architecture §7.3 (confirm/reauth; keying) | AD-06, §7.3 | Align throttles and IP+email/token keys |
| SEC-04 | CSRF skipped on public auth mutations; `tm_csrf_bootstrap` unused | AD-05, §7.2 | Enforce bootstrap CSRF or document approved exception |
| SEC-05 | Profile upload trusts client MIME; storage join not resolve-hardened | FR-05, §7.4 | Magic-byte check; path containment; authz’d serving |
| SEC-06 | TLS not in Compose proxy; Secure cookie env-dependent | NFR-01, DR-19, WU-23 | Prod TLS + `COOKIE_SECURE=true` |
| SEC-08 | Reauth tokens held plaintext in process memory | FR-06, NFR-02 | Persist hashed reauth tokens with TTL |

---

## 4. Remaining nice-to-have (open)

| ID | Title | Recommendation |
| --- | --- | --- |
| CR-07 | Unused `pg` dependency in database package | Remove unless dual-driver re-approved |
| CR-08 | Task detail duplicate scope controls | One clear scope control |
| CR-09 | Manual a11y / browser matrix / multi-client SSE open | Execute in Step 7 |
| SEC-07 | Register discloses email already registered | Align with anti-enumeration if required |
| SEC-09 | Picture URLs path-shaped when serving is enabled | Signed URLs / owner session |
| SEC-10 | SQLite FS permissions / shared DB ops residual | Encrypted volume + restrictive perms in prod |

---

## 5. Controls verified OK (security)

| Control | Evidence |
| --- | --- |
| Argon2id | `auth.service.ts` / `profile.service.ts`; domain password min length |
| Auth-mail tokens hashed at rest | SHA-256 `hashToken`; TTL + `consumedAt` |
| CSRF on authenticated mutations | `CsrfGuard` + SPA `X-CSRF-Token` |
| Cookie flags | HttpOnly, SameSite=Lax, Secure when prod/`COOKIE_SECURE` |
| Idle expiry + **activity refresh** | `SessionGuard` idle check + `touchSessionActivity` (post-fix) |
| Ownership / IDOR | Tasks/categories `{ id, ownerId }`; notifications by user |
| Error envelope | No stack to client |
| Secrets hygiene | `.gitignore` for `.env`, `.data/`, sqlite, uploads |
| AD-16 driver | `node:sqlite`, WAL, migrations, shared path resolver |
| Mail logging | Envelope only (post SEC-02) |

---

## 6. Requirements / AC coverage notes

| ID | Coverage | Notes |
| --- | --- | --- |
| FR-04 / NFR-09 | **Remediated in code + unit tests** | Timed live inactivity matrix still recommended in Step 7 |
| AC-01–AC-17 | Partial / deferred as before | See `05-implementation-report.md`; E2E/perf/a11y still open |
| AD-16 | Covered | Unchanged by this remediation |
| NFR-02 (tokens in logs) | **Remediated** for ConsoleMailer | SMTP Path-1 still deferred |

---

## 7. Verification limitations (unchanged process gaps)

| Limitation | Classification |
| --- | --- |
| Path-1: no Docker/Compose/WSL; MinIO/Mailpit unused | process / environment |
| SMTP not verified (ConsoleMailer) | process / environment |
| Full auth matrix timed E2E (30m inactivity) not scripted | process — unit coverage added for bump taxonomy |
| API/SQL/integration suites largely deferred | process / environment |
| Multi-client SSE harness deferred | process / environment |
| SPA E2E / Playwright deferred | process / environment |
| WCAG axe / SR / 320px deferred | process / environment |
| WU-22 perf deferred; perf doc still Postgres-oriented (CR-05) | process + open should-fix |
| TLS / encrypted volumes checklist-only (SEC-06) | process / ops |

---

## 8. Recommendations (updated order)

1. ~~Fix CR-01 / SEC-01~~ **Done**
2. ~~Fix SEC-02~~ **Done**
3. Address remaining should-fix (SEC-03/04/08, CR-02/03/05) when approved
4. Execute Step 7 Verify against AC + deferred harnesses when instructed
5. Do not claim NFR-01 transit / SMTP / WU-22 complete until exercised

---

## 9. Gate

| Item | Status |
| --- | --- |
| Step 6 review artifact | `06-review.md` (AGENTS.md name) |
| Must-fix CR-01 / SEC-01 / SEC-02 | **Fixed + unit-tested** |
| Remaining should-fix / nice-to-have | Documented open (above) |
| Commit / push | **Not started** — await explicit human request |
| Step 7 Verify | **Not started** — await explicit human go-ahead |

---

## 10. Change history

| Date | Change |
| --- | --- |
| 2026-11-29 | Initial Step 6 code + security review (`code-review.md`). |
| 2026-11-29 | Must-fix remediated; regression tests added; artifact renamed/aligned to `06-review.md`; remaining should-fix documented. |
