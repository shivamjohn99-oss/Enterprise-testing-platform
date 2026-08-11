# Master Plan

_Last updated: 2026-07-31_

## Current Project Vision

Build the Enterprise Testing Portal: a React/Express web application that lets enterprise teams plan, trigger, monitor, and report on automated test runs. The portal doesn't reimplement browser automation itself — it orchestrates the separate, external LIMSTESTING Playwright project, spawning and streaming its real test runs.

Development now follows the phased implementation plan in [docs/implementation-plan/001-project-roadmap.md](../docs/implementation-plan/001-project-roadmap.md) — 10 steps, each implemented only when explicitly requested, each independently reviewable. That document (and its 10 step files) is the authoritative day-to-day plan going forward; this file tracks overall status.

## Current Progress

**Steps 1–9 of the implementation plan are complete:**

- npm-workspaces monorepo (`frontend`, `backend`, `shared`) with TypeScript, ESLint, and Prettier configured project-wide.
- Full folder structure in place; every backend folder except `worker/` and `report/` is now implemented (`agents/`, `database/`, `utils/`, `repository-analysis/`, `knowledge/`, `ai/`, `bug-analysis/`, `workflow-discovery/`, `planner/`, `healing/`).
- Complete documentation set (`docs/`), API contract (`api/openapi.yaml`, 28 paths), and this planning/logging system.
- **"Run Test" page**: a Product/Module/Test Type/Browser/Environment form, backed by a real `GET /api/test-config` endpoint.
- **Real execution, all three LIMSTESTING modules**: `POST /api/test-runs` spawns the Playwright CLI for Patient Registration, Employee Master, and Field Boy Master (7 verified `@smoke` tests each — 21/21 passed live against the UAT app), streamed live over SSE, with SQLite-persisted history.
- **Repository analysis (Step 3)**: static parsers turn LIMSTESTING's page objects, specs, and test-data into a structured `RepositorySnapshot`, verified against real content.
- **Knowledge base (Step 4)**: ingests the Step 3 snapshot plus LIMSTESTING's real markdown docs (409 entries live), individual defects independently retrievable.
- **AI Orchestrator (Step 5)**: Claude API integration (`@anthropic-ai/sdk`) and its surrounding infrastructure. No API key available yet — the no-key failure path is verified live; the real LLM round-trip is not.
- **Bug Analysis Agent (Step 6)**: known-defect fast-path + stale-auth detection ahead of any LLM call, verified live against real historical failures (correctly separates the real `PREG-P-005` assertion failure from a RateType-shaped failure matching the real `BUG-PREG-001`).
- **Workflow Discovery (Step 7)**: the first step to drive the live UAT app directly — a non-destructive Patient Registration walk verified live (8 real captured steps, confirmed no record created, correct documented/discovered comparison).
- **Test Generation (Step 8)**: goal-grounded scenario proposals with real dedup against Step 3's existing tests and approval-gated export, verified live except generation itself (needs a real API key).
- **Self-Healing (Step 9)**: the highest-risk step — classification, confidence-gated retry, and a human-approval-gated write-back to LIMSTESTING, verified end-to-end against a real, deliberately-broken scratch locator including a real file write-back and a re-verified fix.

## Upcoming Features

See [docs/implementation-plan/001-project-roadmap.md](../docs/implementation-plan/001-project-roadmap.md) for the authoritative phase breakdown and [plans/NEXT_TASK.md](NEXT_TASK.md) for what's next (Step 10 — Enterprise Features, the final step, not to be started until explicitly requested). `docs/ROADMAP.md` predates the implementation-plan and describes phases at a coarser grain — worth reconciling the two eventually (tracked in `docs/TASKS.md`), but the implementation-plan is authoritative where they differ.

## Today's Goal (2026-07-31)

1. Stand up the full production-ready project scaffold end-to-end. **Complete.**
2. Build the "Run Test" form per the user's specified fields, with backend-driven options. **Complete.**
3. Connect the portal to LIMSTESTING so "Run Test" actually executes Patient Registration tests, with live streaming output. **Complete.**
4. Create the phased `docs/implementation-plan/` roadmap; re-verify Step 1; implement Step 2 (all three modules + persistent run history) exactly per the plan documents. **Complete.**
5. Implement Steps 3 (Repository Analysis), 4 (Knowledge Base), and 5 (AI Orchestrator) exactly per the plan documents. **Complete** — except the live Claude API round-trip, pending a real API key.
6. Implement Steps 6 (Bug Analysis), 7 (Workflow Discovery), 8 (Test Generation), and 9 (Self-Healing) exactly per the plan documents. **Complete** — except the AI-generation paths in Steps 6/8/9, pending a real API key; verified live end-to-end otherwise, including a real write-back to LIMSTESTING for Step 9.
