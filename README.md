# Task Management Application — Capstone README

Agentic SDLC Capstone on Cursor: a **Task Management Application** (React/Vite SPA, NestJS API + worker, SQLite via built-in `node:sqlite`) delivered through an eight-step agentic pipeline, plus a **later** centralized orchestration layer (`/sdlc-orchestrate`) that manages pipeline state, prerequisites, and human-in-the-loop (HITL) gates.

| Field | Value |
| --- | --- |
| Repository | [Sathish8689-Sathish8689/Capstone-Cursor](https://github.com/Sathish8689-Sathish8689/Capstone-Cursor) |
| Feature branch | `feature/task-management-app` |
| Pull request | [PR #1](https://github.com/Sathish8689-Sathish8689/Capstone-Cursor/pull/1) — **Open** (not merged; per recorded evidence in [`pr-evidence.md`](.cursor-template/docs/work/active/step8-pr/pr-evidence.md)) |
| Pipeline authority | [`.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md`](.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md) |
| Operating instructions | [`AGENTS.md`](AGENTS.md) |

> **Scope honesty.** Steps 1–8 were executed with step workers, HITL approvals, and on-disk deliverables. Centralized orchestration (P0–P4) was implemented afterward and validated with **22/22** configuration checks. This is **not** a claim of fully automated end-to-end pipeline execution or production readiness. Path-1 verification is a **Conditional PASS**.

---

## Table of contents

1. [Project overview and capstone objectives](#1-project-overview-and-capstone-objectives)
2. [Business requirements and application features](#2-business-requirements-and-application-features)
3. [Technology stack and system architecture](#3-technology-stack-and-system-architecture)
4. [Repository folder structure](#4-repository-folder-structure)
5. [Agentic SDLC framework](#5-agentic-sdlc-framework)
6. [Steps 1-8 execution walkthrough](#6-steps-1-8-execution-walkthrough)
7. [Centralized orchestration](#7-centralized-orchestration)
8. [Prerequisites, installation, and Windows startup](#8-prerequisites-installation-and-windows-startup)
9. [SQLite initialization and persistence](#9-sqlite-initialization-and-persistence)
10. [Application usage and demonstration](#10-application-usage-and-demonstration)
11. [Testing and verification results](#11-testing-and-verification-results)
12. [Git branching, commits, and PR #1](#12-git-branching-commits-and-pr-1)
13. [Troubleshooting](#13-troubleshooting)
14. [Known limitations and outstanding findings](#14-known-limitations-and-outstanding-findings)
15. [Beginner guide: run Agentic SDLC on a new project](#15-beginner-guide-run-agentic-sdlc-on-a-new-project)
16. [Completion summary and deliverable links](#16-completion-summary-and-deliverable-links)

---

## Two timelines (read this first)

| Timeline | What happened | What it is not |
| --- | --- | --- |
| **A — Capstone product delivery (Steps 1–8)** | Requirements → architecture → design review → impl plan → implementation → review → verify → open PR #1, with human approvals and step agents/skills/commands | Not “zero-touch” automation; commits/push/PR create/merge required explicit human requests |
| **B — Centralized orchestration (after Step 8 evidence)** | Orchestrator command/skill/agent, `PIPELINE_STATE.md`, `RECONCILE.md`, hooks, dry-run / **22/22** validation | Not a re-run of Steps 1–8; does not modify app code or re-run application tests by default |

Authority for current orchestration status: [`PIPELINE_STATE.md`](.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md). Historical “awaiting approval” lines in older `SESSION_STATE.md` files are **not** authoritative when later evidence supersedes them — see [`RECONCILE.md`](.cursor-template/docs/work/active/sdlc-pipeline/RECONCILE.md).

---

## 1. Project overview and capstone objectives

### 1.1 Product

A responsive web Task Management Application where an authenticated user creates, organizes, schedules, and tracks private tasks — including categories, subtasks/checklists, reminders, recurrence, list/calendar/dashboard/archive views, notifications, profile, and appearance preferences (System Default / Light / Dark).

### 1.2 Capstone objectives

| Objective | Evidence in this repo |
| --- | --- |
| Apply an eight-step Agentic SDLC on Cursor | Commands under `.cursor/commands/sdlc-0*.md`, skills, agents, and root deliverables |
| Preserve approved baselines under HITL | [`01-requirements.md`](01-requirements.md), [`02-architecture.md`](02-architecture.md); hook `guard-baselines.ps1` |
| Deliver a runnable Path-1 local stack | Node.js + SQLite file; Compose optional |
| Review, verify, and open a PR with SDLC evidence | [`06-review.md`](06-review.md), [`07-verify-report.md`](07-verify-report.md), [PR #1](https://github.com/Sathish8689-Sathish8689/Capstone-Cursor/pull/1) |
| Add centralized orchestration without rewriting history | Timeline B artifacts under `.cursor-template/docs/work/active/sdlc-pipeline/` |

### 1.3 Approved baselines (do not rewrite casually)

| Artifact | Step | Status |
| --- | --- | --- |
| [`01-requirements.md`](01-requirements.md) | 1 | Approved (R1–R14) |
| [`02-architecture.md`](02-architecture.md) | 2 | Approved (includes AD-16 SQLite) |
| [`03-design-review.md`](03-design-review.md) | 3 | Approved — Conditional Pass |
| [`04-impl-plan.md`](04-impl-plan.md) | 4 | Approved (DR-01–DR-08 closed at plan level) |

Baseline edits to `01-requirements.md` / `02-architecture.md` require naming the file in the same turn as human approval and the one-shot marker `.cursor/approvals/baseline-write.ok` (see hooks below).

---

## 2. Business requirements and application features

Source: approved [`01-requirements.md`](01-requirements.md).

| Catalog | Count / range |
| --- | --- |
| Functional requirements | FR-01–FR-62 |
| Non-functional requirements | NFR-01–NFR-10 |
| Business rules | BR-01–BR-25 |
| Acceptance criteria | AC-01–AC-17 |

### 2.1 User story (summary)

As a user, I want to create, view, edit, delete, organize, prioritize, schedule, and track my tasks so I can manage daily activities efficiently, and I want appearance preferences to be shown and applied.

### 2.2 Feature areas

| Area | Highlights |
| --- | --- |
| Access & security | Register / login / logout; password ≥15 characters; Argon2id; cookie sessions; CSRF; 30-minute inactivity (user-initiated activity only); auth-only transactional email for reset and email-change |
| Profile & preferences | Display name, email, optional picture (JPG/PNG/WebP ≤2 MB); time zone; date/time formats; reminder mute (overdue cannot be muted); account delete with reauth |
| Appearance | System Default / Light / Dark; immediate apply; retain across sessions; System Default follows OS |
| Categories & tasks | Category CRUD; task CRUD with status, priority, due date, description; versioned updates |
| Subtasks & checklists | Nested replace; complete-parent warning when children incomplete |
| Reminders & recurrence | ≤5 reminders; recurrence scopes; skip; this-and-future edit/delete; worker materialization |
| Views | List, calendar (Monday week start), dashboard aggregates, archive/restore |
| Feedback & sync | Validations, notifications (reminder due / overdue), SSE sync, network-unavailable messaging |

### 2.3 Out of scope (initial release)

Sharing/collaboration, attachments, comments, external calendars, product (non-auth) email / SMS / push, native mobile/desktop, full offline, data export, multi-category tasks, nested subtask trees beyond one level, roles beyond the standard user — see `01-requirements.md` §4.2.

---

## 3. Technology stack and system architecture

Source: approved [`02-architecture.md`](02-architecture.md) (AD-16 SQLite supersedes AD-02 PostgreSQL).

### 3.1 Stack

| Layer | Choice |
| --- | --- |
| Client | React + TypeScript (Vite SPA) |
| API | NestJS (N-layered) |
| Worker | NestJS worker (15s tick locally) |
| Database | SQLite via built-in `node:sqlite` (custom TypeORM driver) |
| Object storage | MinIO in Compose; **Path-1** uses `LocalStorageAdapter` → `.data/uploads` |
| Sync | SSE + SQLite outbox |
| Mail | SMTP in Compose; **Path-1** uses ConsoleMailer |
| Auth | Argon2id; HTTP-only cookies; CSRF; auth rate limits |
| Deploy | Node.js local runtime; optional Docker Compose |

### 3.2 Context diagram

```mermaid
flowchart LR
  User[Authenticated user browsers]
  App[Task Management System]
  Mail[Transactional SMTP]
  User -->|HTTPS REST SSE cookies| App
  App -->|Auth-only email| Mail
```

### 3.3 Container diagram (Compose-shaped; local Path-1 omits proxy/MinIO/mail)

```mermaid
flowchart TB
  subgraph Clients
    Browser[Responsive Web SPA]
  end

  subgraph Runtime["Local Path-1 or optional Compose"]
    Proxy[Reverse proxy TLS]
    Web[Static SPA / Vite]
    API[API service]
    Worker[Background worker]
    DB[(SQLite file)]
    Minio[(MinIO)]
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

**Approved local Path-1:** run `api`, `worker`, and `web` on the host against a shared SQLite file. Compose is optional and was not required for Step 7 verification.

### 3.4 Component responsibilities

| Component | Responsibility |
| --- | --- |
| SPA (`apps/web`) | Auth UI, list/calendar/dashboard/archive, task detail, profile/preferences/appearance, SSE client, theme |
| API (`apps/api`) | Auth, CSRF, sessions, CRUD, search/filter, preferences, profile, SSE publisher |
| Worker (`apps/worker`) | Recurrence materialize, reminder-due, overdue-once jobs |
| `packages/database` | Entities, migrations, `node:sqlite` driver |
| `packages/domain` | Pure helpers (filters, dashboard, recurrence/skip, activity taxonomy) |

### 3.5 Selected architecture decisions

| ID | Decision |
| --- | --- |
| AD-01 | React+Vite SPA + NestJS API |
| AD-16 | SQLite via `node:sqlite` (no separate DB server; no native better-sqlite3 addon) |
| AD-03–AD-06 | Sessions, Argon2id, CSRF, auth rate limits |
| AD-07–AD-09 | SSE + outbox; user-initiated session activity; idempotent job ledger |
| AD-11 | N-layered API |
| AD-13 | Auth-only transactional email |
| AD-14 | Version all mutable aggregates |
| AD-15 | Production encryption checklist (at-rest) |

Full diagrams and AD table: [`02-architecture.md`](02-architecture.md).

---

## 4. Repository folder structure

```text
Capstone-Cursor/
├── AGENTS.md                          # Capstone + orchestrator operating rules
├── README.md                          # This file
├── 01-requirements.md                    # Step 1 baseline
├── 02-architecture.md                    # Step 2 baseline
├── 03-design-review.md                   # Step 3
├── 04-impl-plan.md                       # Step 4
├── 05-implementation-report.md           # Step 5 summary
├── 06-review.md                          # Step 6
├── 07-verify-report.md                   # Step 7
├── 08-pr-evidence.md                    # Step 8 index → nested pr-evidence (canonical)
├── package.json                       # npm workspaces root
├── docker-compose.yml                 # Optional full stack
├── .env.example                       # Env template (copy to .env)
├── .data/                             # Local SQLite + uploads (gitignored content)
├── apps/
│   ├── api/                           # NestJS API
│   ├── worker/                        # NestJS worker
│   └── web/                           # Vite React SPA (+ A11Y_CHECKLIST.md)
├── packages/
│   ├── database/                      # TypeORM + node:sqlite
│   └── domain/                        # Pure domain helpers + unit tests
├── docs/
│   ├── deferred-runtime-tests.md
│   ├── perf-validation-deferred.md
│   └── deploy-encryption-checklist.md
├── .cursor/
│   ├── agents/                        # 00–08 SDLC agents (+ security auditor)
│   ├── skills/                        # 00–08 SDLC skills
│   ├── commands/                      # /sdlc-orchestrate, /sdlc-01 … /sdlc-08
│   ├── hooks/                         # PowerShell guards
│   ├── hooks.json
│   ├── rules/sdlc-pipeline.mdc
│   └── approvals/                     # One-shot markers (e.g. baseline-write.ok)
└── .cursor-template/docs/work/active/
    ├── sdlc-pipeline/                 # PIPELINE_STATE, RECONCILE, DRY_RUN, validate script
    ├── step5-acceleration/ … step8-pr/
    └── wu-01-… / wu-02-… / wu-03-15-backend/
```

| Path | Purpose |
| --- | --- |
| Root `*.md` deliverables | Human-approved SDLC artifacts |
| `apps/*`, `packages/*` | Application monorepo |
| `.cursor/agents|skills|commands` | Agentic SDLC workers + orchestrator |
| `.cursor/hooks*` | Baseline write deny; destructive git ask; stop audit |
| `.cursor-template/docs/work/active/` | Session state, PR evidence, pipeline authority |

---

## 5. Agentic SDLC framework

### 5.1 Step map (orchestrator + Steps 1-8)

| Step | Name | Command | Skill | Agent(s) | Primary artifact |
| --- | --- | --- | --- | --- | --- |
| 0 | Orchestrator | `/sdlc-orchestrate` | [`00-sdlc-orchestrator`](.cursor/skills/00-sdlc-orchestrator/SKILL.md) | [`00-sdlc-orchestrator`](.cursor/agents/00-sdlc-orchestrator.md) | `PIPELINE_STATE.md` |
| 1 | Requirements | `/sdlc-01-requirements` | `01-sdlc-requirements` | `01-ba-requirements` | [`01-requirements.md`](01-requirements.md) |
| 2 | Architecture | `/sdlc-02-architecture` | `02-sdlc-architecture` | `02-solution-architect` | [`02-architecture.md`](02-architecture.md) |
| 3 | Design Review | `/sdlc-03-design-review` | `03-sdlc-design-review` | `03-design-reviewer` | [`03-design-review.md`](03-design-review.md) |
| 4 | Impl Planning | `/sdlc-04-impl-planning` | `04-sdlc-impl-planning` | `04-impl-planner` | [`04-impl-plan.md`](04-impl-plan.md) |
| 5 | Implementation | `/sdlc-05-implementation` | `05-sdlc-implementation` | `05-fullstack-implementer` | App code + [`05-implementation-report.md`](05-implementation-report.md) |
| 6 | Review | `/sdlc-06-review` | `06-sdlc-review` | `06-code-reviewer`, `06-security-auditor` | [`06-review.md`](06-review.md) |
| 7 | Verify | `/sdlc-07-verify` | `07-sdlc-verify` | `07-verifier` | [`07-verify-report.md`](07-verify-report.md) |
| 8 | PR | `/sdlc-08-pr` | `08-sdlc-pr` | `08-pr-agent` | PR #1 + [`08-pr-evidence.md`](08-pr-evidence.md) (canonical: [`.cursor-template/docs/work/active/step8-pr/pr-evidence.md`](.cursor-template/docs/work/active/step8-pr/pr-evidence.md)) |

### 5.2 Cross-cutting rules

- **Propose → human approval → write** only approved paths.
- Do **not** advance to step N+1 without explicit go-ahead.
- Commit, push, PR create, and merge are **independent** gates.
- Prefer `/sdlc-orchestrate status|resume` before starting a step worker when a pipeline is active.
- Resume **reuses** completed deliverables; do not repeat completed phases unless re-opened.

### 5.3 Hooks

Configured in [`.cursor/hooks.json`](.cursor/hooks.json):

| Event | Script | Behavior |
| --- | --- | --- |
| `preToolUse` (edit tools) | [`.cursor/hooks/guard-baselines.ps1`](.cursor/hooks/guard-baselines.ps1) | Deny edits to `01-requirements.md` / `02-architecture.md` **and** legacy `requirements.md` / `architecture.md` unless `.cursor/approvals/baseline-write.ok` exists (consumed on allow) |
| `beforeShellExecution` | [`.cursor/hooks/guard-shell.ps1`](.cursor/hooks/guard-shell.ps1) | Ask before `git push`, force-push, and `git reset --hard` |
| `stop` | [`.cursor/hooks/step-exit-checklist.ps1`](.cursor/hooks/step-exit-checklist.ps1) | Audit-only write to `.cursor/hooks/last-stop.json` |

---

## 6. Steps 1-8 execution walkthrough

This section documents **Timeline A** — the completed capstone delivery (Path-1 Conditional PASS; not full automated E2E). Status values below follow [`PIPELINE_STATE.md`](.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md).

```mermaid
flowchart LR
  S1[1 Requirements] --> S2[2 Architecture]
  S2 --> S3[3 Design Review]
  S3 --> S4[4 Impl Plan]
  S4 --> S5[5 Implementation]
  S5 --> S6[6 Review]
  S6 --> S7[7 Verify]
  S7 --> S8[8 PR open]
```

### Step 1 — Requirements

| Item | Detail |
| --- | --- |
| Objective | Elicit FR/NFR/BR with AC-01–AC-17 traceability |
| Inputs | JIRA user story / AC; human Q1–Q52; resolutions R1–R14 |
| Agent / command / skill | `01-ba-requirements` · `/sdlc-01-requirements` · `01-sdlc-requirements` |
| Activities | Conflict reconciliation; scope in/out; appearance and auth-email alignment |
| Approval gate | Human approved requirements (R1–R14) |
| Deliverable | [`01-requirements.md`](01-requirements.md) |
| Completion evidence | Status Approved in deliverable header; pipeline `skipped_reuse` |

### Step 2 — Architecture

| Item | Detail |
| --- | --- |
| Objective | Stack, containers, security, data flow, deployment, AD log |
| Inputs | Approved `01-requirements.md` |
| Agent / command / skill | `02-solution-architect` · `/sdlc-02-architecture` · `02-sdlc-architecture` |
| Activities | NestJS + React design; later AD-16 PostgreSQL → SQLite |
| Approval gate | Human approved architecture (incl. AD-16) |
| Deliverable | [`02-architecture.md`](02-architecture.md) |
| Completion evidence | Approved header; AD-16 / §18; pipeline `skipped_reuse` |

### Step 3 — Design Review

| Item | Detail |
| --- | --- |
| Objective | Review API/UI/domain gaps against baselines without rewriting them |
| Inputs | `01-requirements.md`, `02-architecture.md` |
| Agent / command / skill | `03-design-reviewer` · `/sdlc-03-design-review` · `03-sdlc-design-review` |
| Activities | 25 findings; DR-01–DR-08 gates for planning |
| Approval gate | Conditional Pass; blockers for impl deferred into Step 4 |
| Deliverable | [`03-design-review.md`](03-design-review.md) |
| Completion evidence | Approved — Conditional Pass; pipeline `skipped_reuse` |

### Step 4 — Implementation Planning

| Item | Detail |
| --- | --- |
| Objective | Work breakdown, risks, test strategy; no application code |
| Inputs | Design review Conditional Pass; baselines |
| Agent / command / skill | `04-impl-planner` · `/sdlc-04-impl-planning` · `04-sdlc-impl-planning` |
| Activities | WU-00–WU-23; DR-01–DR-08 closed at plan level |
| Approval gate | Human approved `04-impl-plan.md` |
| Deliverable | [`04-impl-plan.md`](04-impl-plan.md) |
| Completion evidence | Approval §; pipeline `skipped_reuse` |

### Step 5 — Implementation

| Item | Detail |
| --- | --- |
| Objective | Implement Path-1 app per plan and AD-16 |
| Inputs | Approved `04-impl-plan.md` |
| Agent / command / skill | `05-fullstack-implementer` · `/sdlc-05-implementation` · `05-sdlc-implementation` |
| Activities | Monorepo scaffold; schema; WU-03–15 API/worker; WU-16–20 SPA; deferred harness docs |
| Approval gate | Conditional approval for Path-1 (Compose/SMTP/MinIO/E2E deferred) |
| Deliverables | `apps/*`, `packages/*`, [`05-implementation-report.md`](05-implementation-report.md), [`docs/`](docs/) |
| Session evidence | `wu-01-compose-scaffold`, `wu-02-schema-migrations`, `wu-03-15-backend`, `step5-acceleration` under `.cursor-template/docs/work/active/` |
| Completion evidence | Pipeline Step 5 `complete` |

### Step 6 — Review

| Item | Detail |
| --- | --- |
| Objective | Quality + security review; readonly reviewers |
| Inputs | Implementation evidence; baselines; plan |
| Agents / command / skill | `06-code-reviewer`, `06-security-auditor` · `/sdlc-06-review` · `06-sdlc-review` |
| Activities | Must-fix identified then remediated (CR-01/SEC-01 session activity; SEC-02 ConsoleMailer) |
| Approval gate | Pass with remaining should-fix / nice-to-have |
| Deliverable | [`06-review.md`](06-review.md) |
| Session evidence | [`.cursor-template/docs/work/active/step6-code-review/SESSION_STATE.md`](.cursor-template/docs/work/active/step6-code-review/SESSION_STATE.md) (historical gate text stale — see RECONCILE) |
| Completion evidence | Must-fix FIXED; pipeline Step 6 `complete` |

### Step 7 — Verify

| Item | Detail |
| --- | --- |
| Objective | Feasible Path-1 gates vs AC/FR/NFR |
| Inputs | `06-review.md` with must-fix closed; implementation |
| Agent / command / skill | `07-verifier` · `/sdlc-07-verify` · `07-sdlc-verify` |
| Activities | typecheck; **44** unit tests; health + SPA smoke; AC matrix PARTIAL/BLOCKED where deferred |
| Approval gate | Human approved `07-verify-report.md` write |
| Deliverable | [`07-verify-report.md`](07-verify-report.md) — **Conditional PASS (Path-1)** |
| Session evidence | [`.cursor-template/docs/work/active/step7-verify/SESSION_STATE.md`](.cursor-template/docs/work/active/step7-verify/SESSION_STATE.md); commit `2782146` |
| Completion evidence | Status **Approved**; pipeline Step 7 `complete` |

### Step 8 — PR Using Agentic SDLC

| Item | Detail |
| --- | --- |
| Objective | Open PR linking SDLC evidence after Verify Approved |
| Inputs | Approved verify report; feature branch on origin |
| Agent / command / skill | `08-pr-agent` · `/sdlc-08-pr` · `08-sdlc-pr` |
| Activities | Draft PR package; create via **human GitHub UI** (`gh` unavailable to agent at create time) |
| Approval gate | Explicit human approval; **merge not requested** |
| Deliverables | [PR #1](https://github.com/Sathish8689-Sathish8689/Capstone-Cursor/pull/1); [`08-pr-evidence.md`](08-pr-evidence.md) → canonical [`.cursor-template/docs/work/active/step8-pr/pr-evidence.md`](.cursor-template/docs/work/active/step8-pr/pr-evidence.md) |
| Completion evidence | Step 8 **status** = `complete` (step row in `PIPELINE_STATE.md`). Global pipeline **current step** = `done_pr_open` (not a Step 8 status value). Merge = `not_requested`. |

---

## 7. Centralized orchestration

**Timeline B** — implemented after product Steps 1–8 evidence existed. Prefer this entry point for status/resume; step workers remain `/sdlc-0N-*`.

### 7.1 Architecture

```mermaid
flowchart TB
  Human[Human in Cursor chat]
  Orch[sdlc-orchestrate]
  State[PIPELINE_STATE.md]
  Recon[RECONCILE.md]
  Hooks[hooks.json guards]
  Workers[step workers 01-08]
  Arts[Root deliverables plus PR evidence]

  Human --> Orch
  Orch --> State
  Orch --> Recon
  Orch -->|propose only after HITL| Workers
  Workers --> Arts
  Arts --> State
  Hooks -.->|baseline deny or push ask| Human
```

| Piece | Path |
| --- | --- |
| Command | [`.cursor/commands/sdlc-orchestrate.md`](.cursor/commands/sdlc-orchestrate.md) |
| Skill | [`.cursor/skills/00-sdlc-orchestrator/SKILL.md`](.cursor/skills/00-sdlc-orchestrator/SKILL.md) |
| Agent | [`.cursor/agents/00-sdlc-orchestrator.md`](.cursor/agents/00-sdlc-orchestrator.md) |
| Rule | [`.cursor/rules/sdlc-pipeline.mdc`](.cursor/rules/sdlc-pipeline.mdc) |
| State authority | [`PIPELINE_STATE.md`](.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md) |
| Stale index | [`RECONCILE.md`](.cursor-template/docs/work/active/sdlc-pipeline/RECONCILE.md) |
| Validation report | [`DRY_RUN.md`](.cursor-template/docs/work/active/sdlc-pipeline/DRY_RUN.md) |
| Validator script | [`.cursor-template/docs/work/active/sdlc-pipeline/validate-pipeline.ps1`](.cursor-template/docs/work/active/sdlc-pipeline/validate-pipeline.ps1) |

### 7.2 Subcommands

| Command | Behavior |
| --- | --- |
| `/sdlc-orchestrate status` | Load `PIPELINE_STATE.md`; report step status, artifacts, gaps, next action (or `done_pr_open`) |
| `/sdlc-orchestrate resume` | Validate prerequisites for next incomplete step; stop if complete/awaiting approval; **propose** worker — wait HITL; never re-run completed phases |
| `/sdlc-orchestrate next` | Same as resume for one gate only |
| `/sdlc-orchestrate reconcile` | Diff evidence vs state; update only `PIPELINE_STATE.md` and/or `RECONCILE.md` |
| `/sdlc-orchestrate dry-run` | Status + resume logic without writing app code, step deliverables, git, or PR; write [`DRY_RUN.md`](.cursor-template/docs/work/active/sdlc-pipeline/DRY_RUN.md) only when the human asked for dry-run documentation |

### 7.3 Prerequisite checks

| Step | Required before worker |
| --- | --- |
| 1 | — |
| 2 | Step 1 artifact exists and Approved |
| 3 | Steps 1–2 approved; do not rewrite baselines |
| 4 | `03-design-review.md` Conditional Pass or better |
| 5 | `04-impl-plan.md` Approved; DR-01–DR-08 resolved at plan level |
| 6 | Implementation evidence present |
| 7 | `06-review.md` present; must-fix closed |
| 8 | `07-verify-report.md` Approved |

### 7.4 HITL gates

1. Propose → wait → write only approved paths.  
2. No silent advance N → N+1.  
3. Commit / push / PR create / merge never implied by step completion.  
4. Baseline edits need named file + `.cursor/approvals/baseline-write.ok`.

### 7.5 Current pipeline snapshot

| Field | Value (from `PIPELINE_STATE.md`) |
| --- | --- |
| Current step | `done_pr_open` |
| Steps 1–4 | `skipped_reuse` (approved artifacts on disk) |
| Steps 5–8 | `complete` |
| Next actionable | None — await explicit merge instruction only |
| App code / tests via orchestrator | Forbidden unless human requests Verify |

### 7.6 Orchestration validation (22/22)

Controlled run of `validate-pipeline.ps1` on **2026-11-30**: **22 / 22** checks passed, exit **0**. Details: [`DRY_RUN.md`](.cursor-template/docs/work/active/sdlc-pipeline/DRY_RUN.md).

| Checks | Coverage |
| --- | --- |
| 1–8 | Status artifacts Steps 1–8 present |
| 9–10 | `PIPELINE_STATE.md`; resume no-op at `done_pr_open` |
| 11–14 | Verify Approved precondition; prereq blocking simulations |
| 15–20 | No-repeat policy; orchestrator files; hooks; RECONCILE |
| 21–22 | Baseline deny smoke; shell push ask smoke |

**Limitations of that validation:** simulated prereqs (does not spawn workers); hook smoke ≠ proof Cursor Hooks UI loaded the file; no live PR API refresh; **application tests not rerun**; resume policy asserted without executing the full chat agent loop.

---

## 8. Prerequisites, installation, and Windows startup

### 8.1 Prerequisites

| Tool | Notes |
| --- | --- |
| Node.js ≥ 22.13 | Recommended for built-in `node:sqlite` (Path-1). Root `package.json` `engines.node` is `>=20`; prefer 22.13+ for this stack |
| npm ≥ 10 | Workspaces |
| Git | Feature branch workflow |
| Cursor IDE | Agentic SDLC commands, agents, hooks |
| Docker Desktop | **Optional** — only for Compose stack |

### 8.2 Configuration (secrets)

```powershell
Copy-Item .env.example .env
# Edit .env — replace SESSION_SECRET and other placeholders
```

| Key (from `.env.example`) | Role |
| --- | --- |
| `SQLITE_PATH` | Default `.data/task-management.sqlite` |
| `API_PORT` | Default `3000` |
| `SESSION_SECRET` | Session signing (≥32 chars recommended) |
| `CSRF_COOKIE_NAME` | CSRF/session cookie name |
| `CORS_ORIGIN` | CORS origin |
| `MINIO_*` / `SMTP_*` / `PROXY_*` | Compose-oriented; not required for Path-1 ConsoleMailer + local uploads |

Never commit `.env`, `*.pem`, `*.key`, or `secrets/`.

### 8.3 Install and build (Windows PowerShell)

From the repository root:

```powershell
cd C:\Users\Munisathish_Mallu\Capstone-Cursor
npm install
npm run typecheck
npm run build
```

### 8.4 Exact Path-1 startup commands

Open **three** terminals at the repo root:

```powershell
npm run start:api
```

```powershell
npm run start:worker
```

```powershell
npm run start:web
```

| Process | URL / behavior |
| --- | --- |
| API | `http://localhost:3000` — health: `http://localhost:3000/api/health` |
| SPA | `http://localhost:5173` — Vite proxies `/api` and `/sse` → API |
| Worker | 15s tick against the same SQLite file |

Health after DB ready includes `"database":"configured"`.

### 8.5 Optional Docker Compose

```powershell
Copy-Item .env.example .env
docker compose up --build -d
# Then: curl http://localhost/api/health
```

| Route | Target |
| --- | --- |
| `/` | web |
| `/api/*` | api |
| `/sse` | api |
| Mailpit UI | `http://localhost:8025` |
| MinIO | `9000` / `9001` |

Compose validation may be deferred independently of Path-1.

### 8.6 Useful npm scripts (root)

| Script | Command |
| --- | --- |
| Typecheck | `npm run typecheck` |
| Build | `npm run build` |
| Domain + API tests | `npm test` |
| Web tests | `npm run test -w @task-management/web` |
| Migrations (manual) | `npm run build:database` then `npm run migration:run` |

---

## 9. SQLite initialization and persistence

| Topic | Behavior |
| --- | --- |
| Driver | Built-in `node:sqlite` via `packages/database` (`NodeSqliteDatabase`) |
| Default file | `.data/task-management.sqlite` (repo root; directory created as needed) |
| Override | `SQLITE_PATH` (relative paths resolve from repo root) |
| Migrations | `synchronize` **off**; migrations run at API and worker startup |
| Sharing | API and worker use the **same** file; WAL mode (`-wal` / `-shm` may appear beside the DB) |
| Path-1 storage | Profile uploads → `.data/uploads` (MinIO deferred) |

Manual migration helpers:

```powershell
npm run build:database
npm run migration:run
npm run migration:show
```

Do not wipe `.data/` unless you intentionally reset local data. Step 7 verification preserved existing user data.

---

## 10. Application usage and demonstration

### 10.1 Suggested demo flow (Path-1)

1. Start API, worker, and web (§8.4).  
2. Open `http://localhost:5173`.  
3. Register with a unique email and password ≥15 characters; sign in.  
4. Create categories; create tasks with priority, due date, and category.  
5. Add subtasks/checklists; set reminders; configure recurrence if desired.  
6. Exercise list filters/sort, calendar, dashboard, and archive/restore.  
7. Change Appearance (System Default / Light / Dark) under preferences.  
8. Confirm API health still returns `"database":"configured"`.

### 10.2 Path-1 behavior notes

| Concern | Local behavior |
| --- | --- |
| Password reset / email-change mail | ConsoleMailer (console output), not SMTP |
| Profile pictures | Local disk under `.data/uploads` |
| SSE | Code present; multi-client live harness deferred |
| Worker | Required for recurrence materialize and reminder/overdue jobs |

Prior live evidence (this-and-future delete) is recorded in [`05-implementation-report.md`](05-implementation-report.md); Step 7 reused non-destructive evidence rather than mutating preserved DB rows.

---

## 11. Testing and verification results

Figures in this section are from **recorded evidence** (`07-verify-report.md`, `DRY_RUN.md`). They were **not** re-executed for this README update.

### 11.1 Application unit tests — 44/44 (Step 7)

Recorded in [`07-verify-report.md`](07-verify-report.md) (2026-11-29 run; report approved 2026-11-30). **Not rerun** during orchestration validation or for this README.

| Suite | Command | Pass | Fail |
| --- | --- | --- | --- |
| `@task-management/domain` | via `npm test` | 21 | 0 |
| `@task-management/api` | via `npm test` | 7 | 0 |
| `@task-management/web` | `npm run test -w @task-management/web` | 16 | 0 |
| **Total** | | **44** | **0** |

Additional feasible gates that **PASSED**: `npm run typecheck`; `GET /api/health` → 200 `"database":"configured"`; `GET http://127.0.0.1:5173/` → 200.

### 11.2 Orchestration validation — 22/22

| Item | Value |
| --- | --- |
| Script | [`validate-pipeline.ps1`](.cursor-template/docs/work/active/sdlc-pipeline/validate-pipeline.ps1) |
| Report | [`DRY_RUN.md`](.cursor-template/docs/work/active/sdlc-pipeline/DRY_RUN.md) (recorded evidence) |
| Result | **22 / 22** passed, exit 0 |
| Application tests | Not rerun |
| README note | Count taken from the recorded report; validation was not re-run for this README |

### 11.3 AC verification summary (Path-1)

| Status | Count |
| --- | --- |
| Full PASS | 0 |
| PARTIAL | 9 (AC-01–AC-07, AC-10, AC-13) |
| BLOCKED | 8 (AC-08, AC-09, AC-11, AC-12, AC-14–AC-17) |
| FAIL | 0 |

Overall: **Conditional PASS (Path-1)** — feasible local gates passed; full AC/NFR sign-off remains partial/blocked on deferred harnesses.

---

## 12. Git branching, commits, and PR #1


### 12.1 Branching strategy

| Branch | Role |
| --- | --- |
| `main` | Baseline line (e.g. Step 1 finalize at `fc3111a`) |
| `feature/task-management-app` | Capstone delivery + orchestration (tracks `origin/feature/task-management-app`) |

Remote: `https://github.com/Sathish8689-Sathish8689/Capstone-Cursor.git`

### 12.2 Commit history (feature branch, newest first)

| Commit | Message |
| --- | --- |
| `57a89f5` | `feat: complete centralized SDLC orchestration` |
| `2782146` | `docs: complete Step 7 verification` |
| `619b657` | `fix: remediate Step 6 must-fix findings` |
| `67ded08` | `feat: finalize Step 5 SQLite persistence` |
| `deafde9` | `feat: implement Step 5 task management application` |
| `c1f755a` | `docs: complete Step 4 implementation planning` |
| `278fe13` | `docs: complete Step 3 design review` |
| `132da69` | `docs: finalize Step 2 architecture and requirements alignment` |
| `fc3111a` | `docs: finalize Step 1 requirements` *(also on `main`)* |

### 12.3 PR #1

PR metadata below is from **recorded evidence** in [`pr-evidence.md`](.cursor-template/docs/work/active/step8-pr/pr-evidence.md), not a live GitHub API refresh for this README.

| Field | Value |
| --- | --- |
| URL | https://github.com/Sathish8689-Sathish8689/Capstone-Cursor/pull/1 |
| Title | `feat: Task Management App via Agentic SDLC` |
| Base ← Head | `main` ← `feature/task-management-app` |
| State | **Open** (recorded; not live-verified for this README) |
| Merge | **Not performed** (explicitly not requested) |
| Creation path | Human via GitHub UI |
| Evidence note | At PR-open record time: 7 commits, no merge conflicts; later orchestration commit exists on the feature branch |

---

## 13. Troubleshooting

| Symptom | Likely cause | Resolution |
| --- | --- | --- |
| `node:sqlite` / DatabaseSync errors | Node too old | Install Node.js ≥ 22.13; confirm with `node -v` |
| Health without `"database":"configured"` | API started before migrations/path ready or bad `SQLITE_PATH` | Check `.env`; ensure API can create `.data/`; restart API |
| SPA calls fail / CORS | API down or proxy mismatch | Confirm API on `:3000`; use Vite `:5173` (proxies `/api` and `/sse`) |
| Worker not materializing recurrence | Worker not running or different DB file | Start `npm run start:worker`; same `SQLITE_PATH` as API |
| Password reset email “missing” | Path-1 ConsoleMailer | Read API console output; SMTP/Mailpit only with Compose |
| Profile upload issues | Expecting MinIO on Path-1 | Files go to `.data/uploads` locally |
| Cannot edit `01-requirements.md` / `02-architecture.md` | Baseline hook | Human approval + create `.cursor/approvals/baseline-write.ok` for one-shot allow |
| Agent wants to re-run Steps 1–8 | Resume without reading state | Run `/sdlc-orchestrate status` first; completed steps are reuse-only |
| `git push` prompts / blocked in Cursor | `guard-shell.ps1` ask policy | Expected HITL; push only when you explicitly intend it |
| Orchestration “22/22” vs app tests | Different validations | 22/22 = pipeline config; 44/44 = unit tests in Verify |

---

## 14. Known limitations and outstanding findings

### 14.1 Path-1 / deferred verification

See [`docs/deferred-runtime-tests.md`](docs/deferred-runtime-tests.md), [`docs/perf-validation-deferred.md`](docs/perf-validation-deferred.md), and [`07-verify-report.md`](07-verify-report.md) §10.

| Area | Status |
| --- | --- |
| Docker Compose full stack | Deferred for Path-1 verify |
| SMTP / Mailpit reset & email-change E2E | Deferred (ConsoleMailer) |
| MinIO profile storage | Deferred (local disk) |
| Auth/DB/API integration matrix | Deferred |
| SSE multi-client / Last-Event-ID harness | Deferred |
| WCAG manual audit (WU-21 checklist only) | Deferred — [`apps/web/A11Y_CHECKLIST.md`](apps/web/A11Y_CHECKLIST.md) |
| Perf 1k tasks / p95 / sync ≤5 s (WU-22) | Deferred |
| Prod encryption | Checklist only — [`docs/deploy-encryption-checklist.md`](docs/deploy-encryption-checklist.md) |
| Timed 30-minute inactivity live test | Deferred (unit taxonomy present) |

### 14.2 Open review findings

Must-fix **closed**. Still **open** in [`06-review.md`](06-review.md):

| Bucket | IDs |
| --- | --- |
| Should-fix | CR-02–CR-06, SEC-03–SEC-06, SEC-08 |
| Nice-to-have | CR-07–CR-09, SEC-07, SEC-09, SEC-10 |

### 14.3 Documentation staleness

Older session/report gate lines may say “Step 7 not started” / “await approval” even though later steps completed. Prefer [`PIPELINE_STATE.md`](.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md) and [`RECONCILE.md`](.cursor-template/docs/work/active/sdlc-pipeline/RECONCILE.md). Historical files are preserved on purpose.

### 14.4 Production readiness

**Not claimed.** No assertion of full automated E2E SDLC execution, complete AC PASS, or production deployment readiness.

---

## 15. Beginner guide: run Agentic SDLC on a new project

Use this as a **human-supervised** playbook. Adapt names; keep HITL.

### 15.1 One-time setup

1. Create a Cursor project/repo; add `AGENTS.md` describing the product and eight steps.  
2. Copy or author `.cursor/agents`, `.cursor/skills`, `.cursor/commands` for Steps 0–8 (pattern in this repo).  
3. Register hooks (baseline guard, shell ask, stop audit) and verify PowerShell `-File` invocation on Windows.  
4. Create `.cursor-template/docs/work/active/<pipeline-id>/` for `PIPELINE_STATE.md` and `RECONCILE.md`.

### 15.2 Running the pipeline

```text
1. /sdlc-orchestrate status          → see empty/seeded state
2. /sdlc-01-requirements             → propose 01-requirements.md → human approves → write
3. /sdlc-orchestrate next|resume     → only after approval
4. /sdlc-02-architecture             → same propose/approve/write pattern
5. Continue Steps 3–4 similarly
6. /sdlc-05-implementation           → code against approved plan
7. /sdlc-06-review                   → fix must-fix before Verify
8. /sdlc-07-verify                   → record 07-verify-report.md; human Approves
9. /sdlc-08-pr                       → draft PR; human approves push/create; merge only if asked
```

### 15.3 Habits that keep the pipeline honest

| Do | Don't |
| --- | --- |
| Run `status` / `resume` before workers | Silently start Step N+1 |
| Wait for explicit approval before writing artifacts | Treat chat drafts as committed baselines |
| Ask separately for commit, push, PR, merge | Bundle git/PR into “step complete” |
| Document deferred tests explicitly | Claim PASS for unrun E2E/perf |
| Reconcile stale session text into `RECONCILE.md` | Rewrite historical SESSION_STATE to “look current” |

### 15.4 Reusing this capstone’s orchestrator later

On a repo that already finished Steps 1–8:

```text
/sdlc-orchestrate status     → should report done_pr_open (or equivalent)
/sdlc-orchestrate resume     → no-op until you re-open a step or request merge
/sdlc-orchestrate reconcile  → refresh state vs disk evidence
```

---

## 16. Completion summary and deliverable links

### 16.1 What is complete

| Track | Outcome |
| --- | --- |
| Product SDLC Steps 1–8 | Deliverables on disk; Path-1 Conditional PASS; PR #1 **open** |
| Centralized orchestration | Command/skill/agent/state/hooks; **22/22** validation |
| Unit tests (Verify evidence) | **44/44** pass (not rerun in orchestration phase) |

### 16.2 What remains human-owned

- Merge (or close) [PR #1](https://github.com/Sathish8689-Sathish8689/Capstone-Cursor/pull/1)  
- Should-fix / nice-to-have remediation  
- Deferred runtime, E2E, a11y, and perf suites  
- Any production deploy / encryption execution beyond the checklist  

### 16.3 Deliverable index

| Deliverable | Link |
| --- | --- |
| Requirements | [`01-requirements.md`](01-requirements.md) |
| Architecture | [`02-architecture.md`](02-architecture.md) |
| Design review | [`03-design-review.md`](03-design-review.md) |
| Implementation plan | [`04-impl-plan.md`](04-impl-plan.md) |
| Implementation report | [`05-implementation-report.md`](05-implementation-report.md) |
| Code review | [`06-review.md`](06-review.md) |
| Verify report | [`07-verify-report.md`](07-verify-report.md) |
| PR evidence (root index) | [`08-pr-evidence.md`](08-pr-evidence.md) |
| PR evidence (canonical) | [`.cursor-template/docs/work/active/step8-pr/pr-evidence.md`](.cursor-template/docs/work/active/step8-pr/pr-evidence.md) |
| PR #1 | https://github.com/Sathish8689-Sathish8689/Capstone-Cursor/pull/1 |
| Pipeline state | [`.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md`](.cursor-template/docs/work/active/sdlc-pipeline/PIPELINE_STATE.md) |
| Reconcile index | [`.cursor-template/docs/work/active/sdlc-pipeline/RECONCILE.md`](.cursor-template/docs/work/active/sdlc-pipeline/RECONCILE.md) |
| Orchestration validation | [`.cursor-template/docs/work/active/sdlc-pipeline/DRY_RUN.md`](.cursor-template/docs/work/active/sdlc-pipeline/DRY_RUN.md) |
| Agent instructions | [`AGENTS.md`](AGENTS.md) |
| Deferred runtime tests | [`docs/deferred-runtime-tests.md`](docs/deferred-runtime-tests.md) |
| Perf deferred | [`docs/perf-validation-deferred.md`](docs/perf-validation-deferred.md) |
| Deploy encryption checklist | [`docs/deploy-encryption-checklist.md`](docs/deploy-encryption-checklist.md) |
| A11y checklist | [`apps/web/A11Y_CHECKLIST.md`](apps/web/A11Y_CHECKLIST.md) |

---

## Work unit status (Path-1 implementation)

Preserved from the prior README for quick scanning:

| Unit | Status |
| --- | --- |
| WU-01 Compose + monorepo scaffold | Conditionally approved (local OK; Compose deferred) |
| WU-02 Schema/migrations + TypeORM wiring | SQLite file + automatic migrations |
| WU-03 Auth / sessions / CSRF / rate limits | Implemented (integration deferred) |
| WU-04 Password reset / email-change + ConsoleMailer | Implemented (SMTP deferred) |
| WU-05 Categories CRUD | Implemented |
| WU-06 Tasks CRUD + actions + version | Implemented |
| WU-07 Subtasks / checklists nested replace | Implemented |
| WU-08 Reminders ≤5 + reschedule messaging | Implemented |
| WU-09 Recurrence scopes + skip + worker materialize | Implemented |
| WU-10 Search / filter / sort / archive query | Implemented |
| WU-11 Dashboard GET | Implemented |
| WU-12 Preferences versioned PUT | Implemented |
| WU-13 Profile / picture / account delete | Implemented (MinIO deferred → local disk) |
| WU-14 Notifications + reminder/overdue jobs | Implemented |
| WU-15 SSE publisher + replay + full_refresh | Implemented (live harness deferred) |
| WU-16 SPA shell (theme, SSE client, network, session, 409) | Implemented (live SSE E2E deferred) |
| WU-17 SPA auth / profile / preferences | Implemented (UI E2E deferred) |
| WU-18 SPA list + archive | Implemented (UI E2E deferred) |
| WU-19 SPA calendar + dashboard | Implemented (UI E2E deferred) |
| WU-20 SPA task detail | Implemented (UI E2E deferred) |
| WU-21 WCAG / responsive checklist | Checklist at `apps/web/A11Y_CHECKLIST.md` (manual audit deferred) |
| WU-22 Perf validation | Deferred — `docs/perf-validation-deferred.md` |
| WU-23 Deploy encryption checklist | Done — `docs/deploy-encryption-checklist.md` |
| Step 5 overall | Conditionally approved — see `05-implementation-report.md` |
| Steps 6–8 | Complete per `PIPELINE_STATE.md` (PR open, not merged) |

---

*Document updated to reflect repository evidence through the centralized orchestration delivery. Application tests were not rerun for this README update. No commit, push, or PR merge was performed.*
