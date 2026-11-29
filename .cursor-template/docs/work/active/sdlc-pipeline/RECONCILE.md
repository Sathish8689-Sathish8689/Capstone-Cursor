# Stale / historical record reconcile

**Purpose:** Document conflicts between historical session/deliverable gate text and current pipeline evidence.  
**Policy:** Preserve historical deliverables and SESSION_STATE files. Do **not** mass-edit them. `PIPELINE_STATE.md` is authoritative.

| Field | Value |
| --- | --- |
| Recorded | 2026-11-30 |
| Orchestrator | `/sdlc-orchestrate reconcile` |
| Deliverable edits | **None** (preserved) |
| SESSION_STATE edits | **None** (preserved) |

---

## Authoritative vs historical

| Source | Role |
| --- | --- |
| `PIPELINE_STATE.md` | Current orchestration truth |
| Step deliverables (approved content) | Product/design evidence (keep) |
| Historical SESSION_STATE | Audit trail only |
| This file | Supersession / staleness index |

---

## Stale records (do not rewrite)

| Path | Stale claim | Superseded by | Disposition |
| --- | --- | --- | --- |
| `.cursor-template/docs/work/active/step6-code-review/SESSION_STATE.md` | “Await human approval”; Step 7 not started | `step7-verify` + `step8-pr` + Approved `verify-report.md` | Historical; leave frozen |
| `review.md` §9 Gate | Commit/push/Step 7 “Not started” | Steps 7–8 completed; must-fix already fixed | Historical gate section; leave frozen |
| `implementation-report.md` §11–12 | Step 6 “Not started”; commit pending at report time | Later review/verify/PR evidence | Historical snapshot; leave frozen |
| `verify-report.md` metadata line “no … Step 8” | Written before Step 8 | §13 change history 2026-11-30 + `pr-evidence.md` | Prefer change history; leave header frozen |
| Steps 1–4 | No SESSION_STATE | Approval §§ in deliverables + PIPELINE_STATE seed | Acceptable; no backfill required |
| Multiple Step 5 WU SESSION_STATE files | Overlapping “next step” | `step5-acceleration` + PIPELINE_STATE Step 5 `complete` | Keep as WU history |

---

## Non-stale confirmations

| Item | Evidence |
| --- | --- |
| Steps 1–4 approved artifacts | Present at repo root |
| Step 5 implementation report | Present |
| Step 6 must-fix closed | `review.md` CR-01/SEC-01/SEC-02 FIXED |
| Step 7 Approved | `verify-report.md` Status Approved |
| Step 8 PR open | `pr-evidence.md` PR #1; merge not performed |

---

## Hook registration note

| Item | Status |
| --- | --- |
| Scripts | `guard-baselines.ps1`, `guard-shell.ps1`, `step-exit-checklist.ps1` |
| Project `hooks.json` | Registered 2026-11-30 after Windows PowerShell compatibility smoke tests |
| Compatibility | Invoke via `powershell -NoProfile -ExecutionPolicy Bypass -File …` |
