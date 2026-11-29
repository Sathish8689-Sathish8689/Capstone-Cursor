# Stale / historical record reconcile

**Purpose:** Document conflicts between historical session/deliverable gate text and current pipeline evidence.  
**Policy:** Preserve historical deliverables and SESSION_STATE files. Do **not** mass-edit them. `PIPELINE_STATE.md` is authoritative.

| Field | Value |
| --- | --- |
| Recorded | 2026-11-30 |
| Orchestrator | `/sdlc-orchestrate reconcile` |
| Deliverable edits | Filename migration only (see below); approved baseline **content** preserved |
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

## Filename migration (2026-11-30) — Option 2

Numbered root deliverables for onboarding. Renames used `git mv`. Dual-name baseline protection retained.

| Step | Former leaf | Current leaf | Notes |
| --- | --- | --- | --- |
| 1 | `requirements.md` | `01-requirements.md` | Baseline; content unchanged |
| 2 | `architecture.md` | `02-architecture.md` | Baseline; content unchanged (internal text may still cite former names) |
| 3 | `design-review.md` | `03-design-review.md` | Live cross-refs updated |
| 4 | `impl-plan.md` | `04-impl-plan.md` | Live cross-refs updated |
| 5 | `implementation-report.md` | `05-implementation-report.md` | Live cross-refs updated |
| 6 | `review.md` | `06-review.md` | Live cross-refs updated |
| 7 | `verify-report.md` | `07-verify-report.md` | Live cross-refs updated |
| 8 | _(nested only)_ | `08-pr-evidence.md` | **New** root index → canonical nested file |

| Step 8 evidence | Role |
| --- | --- |
| `08-pr-evidence.md` (repo root) | Numbered discovery / orchestration index |
| `.cursor-template/docs/work/active/step8-pr/pr-evidence.md` | **Canonical** full evidence (unchanged) |

### Baseline protection after migration

| Leaf | Protected by `guard-baselines.ps1` |
| --- | --- |
| `requirements.md` | Yes (prevents unprotected recreation) |
| `01-requirements.md` | Yes |
| `architecture.md` | Yes (prevents unprotected recreation) |
| `02-architecture.md` | Yes |

`preserve-baselines.mdc` globs include all four leaves.

### Live references updated

Agents, skills, commands, `sdlc-pipeline.mdc`, `AGENTS.md`, `README.md`, `PIPELINE_STATE.md`, `validate-pipeline.ps1`, and Steps 3–7 / selected `docs/` cross-refs.

### Explicitly not rewritten

| Path class | Disposition |
| --- | --- |
| Historical `SESSION_STATE.md` under work units | Frozen; may cite former filenames |
| Nested `pr-evidence.md` body | Frozen canonical |
| `01-requirements.md` / `02-architecture.md` prose citing old leaves | Content preserved; treat as historical wording inside approved baselines |

---

## Stale records (do not rewrite)

| Path | Stale claim | Superseded by | Disposition |
| --- | --- | --- | --- |
| `.cursor-template/docs/work/active/step6-code-review/SESSION_STATE.md` | “Await human approval”; Step 7 not started | `step7-verify` + `step8-pr` + Approved `07-verify-report.md` | Historical; leave frozen |
| `06-review.md` §9 Gate | Commit/push/Step 7 “Not started” | Steps 7–8 completed; must-fix already fixed | Historical gate section; leave frozen |
| `05-implementation-report.md` §11–12 | Step 6 “Not started”; commit pending at report time | Later review/verify/PR evidence | Historical snapshot; leave frozen |
| `07-verify-report.md` metadata line “no … Step 8” | Written before Step 8 | §13 change history 2026-11-30 + nested `pr-evidence.md` | Prefer change history; leave header frozen |
| Steps 1–4 | No SESSION_STATE | Approval §§ in deliverables + PIPELINE_STATE seed | Acceptable; no backfill required |
| Multiple Step 5 WU SESSION_STATE files | Overlapping “next step” | `step5-acceleration` + PIPELINE_STATE Step 5 `complete` | Keep as WU history |
| SESSION_STATE / nested evidence citing `requirements.md` etc. | Pre-migration paths | Numbered root deliverables + this migration table | Historical; leave frozen |

---

## Non-stale confirmations

| Item | Evidence |
| --- | --- |
| Steps 1–4 approved artifacts | Present at repo root as `01`–`04` |
| Step 5 implementation report | `05-implementation-report.md` |
| Step 6 must-fix closed | `06-review.md` CR-01/SEC-01/SEC-02 FIXED |
| Step 7 Approved | `07-verify-report.md` Status Approved |
| Step 8 PR open | `08-pr-evidence.md` → nested `pr-evidence.md` PR #1; merge not performed |

---

## Hook registration note

| Item | Status |
| --- | --- |
| Scripts | `guard-baselines.ps1` (dual-name), `guard-shell.ps1`, `step-exit-checklist.ps1` |
| Project `hooks.json` | Registered 2026-11-30 after Windows PowerShell compatibility smoke tests |
| Compatibility | Invoke via `powershell -NoProfile -ExecutionPolicy Bypass -File …` |
