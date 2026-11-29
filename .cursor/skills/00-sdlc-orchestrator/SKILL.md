---
name: 00-sdlc-orchestrator
description: Central Agentic SDLC orchestrator — pipeline state, prerequisites, HITL gates, handoffs, and resume for Steps 1–8.
disable-model-invocation: true
---

# Step 0 — SDLC Orchestrator

## When to use

`/sdlc-orchestrate`, `/sdlc-orchestrate status|resume|next|reconcile|dry-run`, or explicit orchestration work.

## Authority

| Source | Role |
| --- | --- |
| `.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md` | **Authority** for current step / status |
| Step deliverables (`01-requirements.md` … `07-verify-report.md`, `08-pr-evidence.md`) | Evidence for seeding and resume |
| Historical `SESSION_STATE.md` under work units | Historical only; see `RECONCILE.md` |
| `/sdlc-0N-*` + `0N` skills/agents | Step workers (unchanged) |

## Subcommands

### `status`

1. Load `PIPELINE_STATE.md` (create/seed from disk evidence if missing).
2. Report each step status, artifact path, and open gaps.
3. Report next actionable step (or `done_pr_open` / blocked).

### `resume`

1. Run prerequisite validation for the next incomplete step.
2. If Steps 1–8 are `complete` or `skipped_reuse` and PR is open → stop; report merge-not-requested unless human asks to merge.
3. If a step is `awaiting_approval` → stop; wait for human.
4. If a step is incomplete and prerequisites pass → **propose** worker invocation (`/sdlc-0N-*`); wait for HITL before spawning writes.
5. Never re-run completed phases.

### `next`

Same as `resume`, but only advances one gate/proposal. Requires explicit human go-ahead before writing or starting N+1.

### `reconcile`

1. Diff deliverable evidence vs `PIPELINE_STATE.md`.
2. Update **only** `PIPELINE_STATE.md` and/or `RECONCILE.md`.
3. Do **not** rewrite historical SESSION_STATE or approved step deliverables unless the human names those files.

### `dry-run`

1. Execute status + resume logic with **no** file writes to app code, step deliverables, git, or PR.
2. Simulate prerequisite **blocking** for an out-of-order step (e.g. attempt Step 5 while pretending Step 4 incomplete) and record PASS/FAIL in `DRY_RUN.md` only when the human asked for dry-run documentation.

## Step map (handoffs)

| Step | Command | Skill | Agent(s) | Artifact |
| --- | --- | --- | --- | --- |
| 1 | `/sdlc-01-requirements` | `01-sdlc-requirements` | `01-ba-requirements` | `01-requirements.md` |
| 2 | `/sdlc-02-architecture` | `02-sdlc-architecture` | `02-solution-architect` | `02-architecture.md` |
| 3 | `/sdlc-03-design-review` | `03-sdlc-design-review` | `03-design-reviewer` | `03-design-review.md` |
| 4 | `/sdlc-04-impl-planning` | `04-sdlc-impl-planning` | `04-impl-planner` | `04-impl-plan.md` |
| 5 | `/sdlc-05-implementation` | `05-sdlc-implementation` | `05-fullstack-implementer` | app code + `05-implementation-report.md` |
| 6 | `/sdlc-06-review` | `06-sdlc-review` | `06-code-reviewer`, `06-security-auditor` | `06-review.md` |
| 7 | `/sdlc-07-verify` | `07-sdlc-verify` | `07-verifier` | `07-verify-report.md` |
| 8 | `/sdlc-08-pr` | `08-sdlc-pr` | `08-pr-agent` | PR + `08-pr-evidence.md` (indexes nested canonical) |

## Prerequisites (block if unmet)

| Step | Required |
| --- | --- |
| 1 | — |
| 2 | Step 1 artifact exists and is Approved |
| 3 | Steps 1–2 approved; do not rewrite baselines |
| 4 | `03-design-review.md` present (Conditional Pass or better) |
| 5 | `04-impl-plan.md` Approved; DR-01–DR-08 resolved at plan level |
| 6 | Implementation evidence present |
| 7 | `06-review.md` present; must-fix closed |
| 8 | `07-verify-report.md` Approved |

On failure: set step `blocked` in `PIPELINE_STATE.md` (when writes allowed), report gaps, **do not** invent work.

## HITL gates

1. Propose → wait for human approval → write only approved paths.
2. Do not advance to step N+1 without explicit human go-ahead.
3. Commit / push / PR create / merge are independent gates; never imply them from step completion.
4. Baseline edits require naming the file + `.cursor/approvals/baseline-write.ok`.
5. Dual-name baseline protection: `requirements.md` / `01-requirements.md` and `architecture.md` / `02-architecture.md` remain gated.

## Resume seeding rules

Prefer on-disk evidence:

- Approved headers / approval §§ in deliverables
- `07-verify-report.md` Status Approved
- `08-pr-evidence.md` (root index) and `.cursor-template/docs/work/active/step8-pr/pr-evidence.md` (canonical) for PR #1

Do not treat stale “awaiting approval” lines in historical SESSION_STATE as authoritative when later evidence shows completion.

## Hard constraints

- Do not repeat completed phases.
- Do not modify application code from the orchestrator.
- Do not rerun application tests unless the human requests Verify work.
- Do not commit, push, or merge PR #1 unless explicitly requested.
