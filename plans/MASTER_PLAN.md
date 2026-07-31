# Master Plan

_Last updated: 2026-07-31_

## Current Project Vision

Build the Enterprise Testing Portal: a React/Express web application that lets enterprise teams plan, trigger, monitor, and report on automated test runs. The portal doesn't reimplement browser automation itself — it orchestrates the separate, external LIMSTESTING Playwright project, spawning and streaming its real test runs.

## Current Progress

Phase 0 (scaffold) is complete, and the portal now actually runs real tests:

- npm-workspaces monorepo (`frontend`, `backend`, `shared`) with TypeScript, ESLint, and Prettier configured project-wide.
- Frontend (React + Vite) and backend (Express) are both running and provably talking to each other via a `/api/health` vertical slice.
- Full folder structure in place; `backend/src/agents/` is no longer a placeholder (see below) — `planner/`, `worker/`, `report/`, `knowledge/` still are.
- Complete documentation set (`docs/`), API contract (`api/openapi.yaml`), and this planning/logging system.
- **"Run Test" page**: a Product/Module/Test Type/Browser/Environment form, backed by a real `GET /api/test-config` endpoint (no hardcoded frontend option lists).
- **Real execution**: `POST /api/test-runs` spawns the Playwright CLI against the user's existing LIMSTESTING checkout (`D:\ITDose\LIMSTESTING`) for Patient Registration, and `GET /api/test-runs/:id/stream` streams live output back over SSE into the form. Verified against the live UAT app — not mocked — including catching and fixing a stale-login-session false negative and two real backend bugs during verification. Only Patient Registration is wired up so far; other LIMSTESTING modules need the same `MODULE_SPEC_MAP` + `@smoke`-tagging treatment.

## Upcoming Features

See [docs/ROADMAP.md](../docs/ROADMAP.md) for the full phase breakdown and [plans/NEXT_TASK.md](NEXT_TASK.md) for candidate next steps. Immediately next: extend execution to more LIMSTESTING modules, persist run history, then Phase 1 foundations (auth, database, routing, CI).

## Today's Goal (2026-07-31)

1. Stand up the full production-ready project scaffold end-to-end. **Complete.**
2. Build the "Run Test" form per the user's specified fields, with backend-driven options. **Complete.**
3. Connect the portal to LIMSTESTING so "Run Test" actually executes Patient Registration tests, with live streaming output. **Complete.**
