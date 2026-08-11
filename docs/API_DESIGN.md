# API Design

## Conventions

- All backend routes are mounted under `/api` (see `backend/src/app.ts`).
- JSON in, JSON out. Request bodies are parsed with `express.json()`.
- Resource routes live in `backend/src/routes/<resource>.routes.ts` and are aggregated in `backend/src/routes/index.ts` under `/api/<resource>`.
- The authoritative API contract is [api/openapi.yaml](../api/openapi.yaml) — keep it in sync when adding or changing endpoints. This document explains *why* the API looks the way it does; the OpenAPI file is the precise, machine-readable *what*.
- Response/request shapes that both frontend and backend need should be defined in `shared/src/` (e.g. `HealthStatus`) so they can't drift.

## Error handling

- Errors are caught by the central `errorHandler` middleware (`backend/src/middleware/errorHandler.ts`) and returned as `{ "error": "<message>" }` with an appropriate status code. Don't `try/catch` and format errors ad hoc in individual controllers — throw, and let the middleware handle it.

## Current endpoints

| Method | Path                       | Description                                              |
| ------ | --------------------------- | ---------------------------------------------------------- |
| GET    | `/api/health`               | Returns backend status/service/timestamp                  |
| GET    | `/api/test-config`          | Returns available products (with their modules), test types, browsers, and environments for the "Run Test" form |
| POST   | `/api/test-runs`            | Starts a real Playwright run against LIMSTESTING for the given `TestRunRequest`. Returns `202` + a `TestRun` (with `id`) immediately — the run itself happens asynchronously. `400` for an unrecognized product/module/browser, `409` if a run is already in progress. |
| GET    | `/api/test-runs/:id/stream` | Server-Sent-Events stream of that run's output: `event: line` per stdout/stderr line (replays everything buffered so far, then streams live), followed by a final `event: done` with the finished `TestRun` (status + exit code), after which the connection closes. `404` for an unknown run id. |
| GET    | `/api/test-runs`            | Paginated run history (`?limit=&offset=`, default limit 20, max 100), newest first. Returns `TestRunListResponse` — summaries only (no log), so the list stays cheap regardless of how large a run's output was. |
| GET    | `/api/test-runs/:id`        | A single run's current state, including its full log — `TestRunDetail`. Works for both in-progress and completed runs; this is what a client that missed the SSE stream (or reloaded the page) uses instead. `404` for an unknown run id. |
| POST   | `/api/repository-analysis/snapshot` | Parses LIMSTESTING (`pages/*.page.js`, `tests/*.spec.js`, `test-data/*.json`) into a structured `RepositorySnapshot` and persists it. `201` + the snapshot. `500` if `LIMS_TESTING_PROJECT_PATH` is not configured. |
| GET    | `/api/repository-analysis/snapshot/latest` | The most recently created snapshot. `404` if none exists yet. |
| GET    | `/api/repository-analysis/snapshot/:id` | A specific snapshot by id. `404` for an unknown id. |
| POST   | `/api/knowledge/ingest`     | Ingests the latest repository snapshot plus LIMSTESTING's markdown docs, fully replacing `knowledge_entries`. `200` + `{ entryCount }`. `409` if no snapshot exists yet (ingest depends on Step 3's output). |
| GET    | `/api/knowledge`            | Query entries by `?module=&category=&q=` (all optional, `q` is a `LIKE` substring match on title/content). |
| GET    | `/api/knowledge/:id`        | A single knowledge entry. `404` for an unknown id. |
| POST   | `/api/ai/health`            | Runs a trivial task through the full AI orchestrator pipeline (`agentManager.dispatch` → `contextBuilder` → `promptBuilder` → `aiService` → provider) — a real pipeline smoke test, not a bare ping. Optional `?module=` scopes the context pull. `503` if `ANTHROPIC_API_KEY` isn't configured; `502` if the provider call itself fails. Both are clean, typed errors — never an unhandled exception. |
| GET    | `/api/ai/logs`              | Query `ai_call_logs` by `?agentType=&from=&to=` (all optional). Every AI call — success, refusal, or failure — has exactly one row here. |
| POST   | `/api/test-runs/:id/analyze` | Bug Analysis Agent (Step 6): analyzes every failure in a completed run. A known-defect fast-path match or a detected stale-auth pattern skips the LLM entirely; otherwise falls through to `agentManager.dispatch("bug-analysis", ...)`. `201` + `BugAnalysis[]`. `404` unknown run, `409` run not finished, `400` no failures to analyze. |
| GET    | `/api/test-runs/:id/analysis` | Retrieve all analyses for a run. |
| POST   | `/api/workflow-discovery/run` | Workflow Discovery (Step 7): drives a live, authenticated browser session through a non-destructive, hardcoded step sequence for a module (only `patient-registration` implemented) and captures a `WorkflowMap`. `201`. `400` for an unsupported module or missing `module` in the body. |
| GET    | `/api/workflow-discovery/run/:id` | Retrieve a discovery run (captured map + AI narrative, if generated). `404` unknown id. |
| GET    | `/api/workflow-discovery/compare/:id` | Lightweight keyword-overlap diff between the discovered map and the corresponding documented `workflow`-category knowledge entries. `404` unknown run, `409` if the run has no captured map (it failed). |
| POST   | `/api/test-plans`           | Test Planner Agent (Step 8): generates a `TestPlan` + `ProposedScenario[]` from a goal + module via `agentManager.dispatch("test-planning", ...)`, deduped against Step 3's real existing test-case titles. `201`. `400` missing goal/module. `503`/`502` if the AI call is unavailable or fails — a plan has no partial value without it. |
| GET    | `/api/test-plans/:id`       | Retrieve a plan and its scenarios. `404` unknown id. |
| PATCH  | `/api/test-plans/:id/scenarios/:scenarioId` | Set a scenario's `reviewStatus` (`approved`/`rejected`/`needs-revision`/`pending`) + optional `reviewerNotes`. `404` unknown plan/scenario, `400` invalid `reviewStatus`. |
| GET    | `/api/test-plans/:id/export` | Markdown export of only the `approved` scenarios, grouped by category to mirror LIMSTESTING's `test-design/<Module>/<Category>.md` convention — an unapproved scenario can never appear, enforced server-side. `404` unknown plan. |
| POST   | `/api/test-runs/:id/heal/:testCaseId` | Healing Agent (Step 9): classifies the failure (`locator-failure`/`assertion-failure`/`stale-auth`/`other`); only a genuine locator-not-found failure proceeds to a live DOM capture + `agentManager.dispatch("locator-healing", ...)` for candidate locators. Every attempt, any classification or outcome, persists a complete `HealingReport`. `201`. `404` unknown run/test case, `400` if the test case didn't fail. |
| GET    | `/api/healing-reports/:id`  | Retrieve a healing report. `404` unknown id. |
| GET    | `/api/healing-reports?status=pending-approval` | List reports awaiting human review. |
| POST   | `/api/healing-reports/:id/approve` | Marks a `pending` report `approved` — does **not** itself touch LIMSTESTING. `404` unknown id, `409` if not currently `pending`. |
| POST   | `/api/healing-reports/:id/reject` | Marks a `pending` report `rejected`. Same guards as approve. |
| POST   | `/api/healing-reports/:id/apply` | The only endpoint in this entire system that writes to LIMSTESTING's source — a single, precise replacement of one locator's selector value in its page-object file. **Impossible on a report that isn't `approved`**, enforced server-side. `404` unknown id, `409` if not `approved`, `400` if the report has no resolvable target/candidate. |

See [api/openapi.yaml](../api/openapi.yaml) for the full schema (SSE is documented there descriptively, since OpenAPI 3.0 has no first-class streaming-response construct).

## `POST /api/test-runs` — why a whitelist, not string concatenation

`productId`/`moduleId`/`browser` in the request body originate from a web form, so `backend/src/agents/playwrightRunner.service.ts` never places them directly into the spawned command. They're looked up in fixed maps (`MODULE_SPEC_MAP`, `BROWSER_PROJECT_MAP`) first; an unrecognized value is rejected with `400` before anything is spawned. See [plans/DECISIONS.md](../plans/DECISIONS.md).

## Run history persistence and restart behavior

Every run and its full log are written to a local SQLite database (`backend/src/database/`, path from `DATABASE_PATH`) as they happen — not just at completion — so `GET /api/test-runs/:id` reflects an in-progress run accurately even without an open SSE connection, and history survives a backend restart. A run still marked `running` when the backend starts up means the previous process was killed or crashed mid-run (its child process and in-memory state are gone and unrecoverable); rather than leaving that row stuck, it's automatically marked `error` at startup. See [plans/DECISIONS.md](../plans/DECISIONS.md).

## Repository analysis, knowledge base, and AI orchestrator (Steps 3–5)

`POST /api/repository-analysis/snapshot` is a read-only, regex/line-based static parser over LIMSTESTING — no AI involved. `POST /api/knowledge/ingest` builds on its output (plus LIMSTESTING's markdown docs) to populate a queryable knowledge base — still no AI. `POST /api/ai/health` is the first endpoint in the chain that talks to an external LLM (Claude API via `@anthropic-ai/sdk`); everything upstream of it works identically with or without `ANTHROPIC_API_KEY` configured. See `backend/src/repository-analysis/README.md`, `backend/src/knowledge/README.md`, and `backend/src/ai/README.md` for each layer's internals, and [plans/DECISIONS.md](../plans/DECISIONS.md) for the design tradeoffs (parser brittleness, category taxonomy, full-replace ingestion, fallback strategy).

## Specialized agents (Steps 6–9)

All four specialized agents follow the same shape established in Step 5: a domain module (`bug-analysis/`, `workflow-discovery/`, `planner/`, `healing/`) that calls `ai/agentManager.dispatch(agentType, task, module?, category?)` rather than talking to the AI provider directly, with its own prompt template in `ai/templates/`. Three different postures toward an AI outage, by design:

- **Step 6 (Bug Analysis)** and **Step 7 (Workflow Discovery)** degrade gracefully — a failed/unavailable AI call still produces a complete, useful result (a clearly-labeled "AI unavailable" analysis; a captured `WorkflowMap` with no narrative), because the deterministic part (evidence gathering; browser capture) has real value on its own.
- **Step 8 (Test Planning)** has no partial value without the LLM — the endpoint returns the AI failure's real status code (`503`/`502`) rather than persisting an empty plan.
- **Step 9 (Self-Healing)** degrades like Step 6/7 for candidate *generation* (a report with zero candidates is still a complete audit record), but every other stage — classification, DOM capture, confidence gating, retry, and especially `apply`'s write-back — is fully deterministic and works identically with or without an API key.

See each module's README (`backend/src/bug-analysis/`, `backend/src/workflow-discovery/`, `backend/src/planner/`, `backend/src/healing/`) for internals, and [plans/DECISIONS.md](../plans/DECISIONS.md) for the keyword-matching calibration lessons that came out of live-verifying all four (a recurring pattern: a single shared word, or a short evidence text's word-fraction, is not enough — require several real overlapping words against a short, specific title).

## Future direction

`worker/` and `report/` remain unimplemented placeholders. Step 10 (Enterprise Features — auth/RBAC, audit logging, executive dashboard) is the only step left in the roadmap.
