# Capstone — Agentic SDLC Instructions

## Project

- **Title:** Task Management Application
- **Approach:** Agentic SDLC Pipeline on Cursor
- **Approved baselines (preserve):** `requirements.md` (Step 1), `architecture.md` (Step 2)

## Eight steps

1. Requirements → `requirements.md`
2. Architecture → `architecture.md`
3. Design Review → `design-review.md`
4. Implementation Planning → `impl-plan.md`
5. Implementation → application code
6. Review → `review.md`
7. Verify → `verify-report.md`
8. PR Using Agentic SDLC → pull request

## Operating rules

- Propose deliverables first; **wait for explicit human approval** before writing step artifacts or starting the next step.
- Do **not** rewrite approved baselines unless the human explicitly names the file and approves the change in the same turn. One-shot marker: `.cursor/approvals/baseline-write.ok`.
- Do **not** commit or push unless the human explicitly requests it. Destructive Git (`push --force`, `reset --hard`) requires interactive approval via hooks.
- Invoke step work with `/sdlc-0N-…` commands or matching skills under `.cursor/skills/`.
- Trace requirements (FR/NFR/BR/AC) and architecture decisions where applicable.
- Do not start Step 3 until the human explicitly instructs it.
