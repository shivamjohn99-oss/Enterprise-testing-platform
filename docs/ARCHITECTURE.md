# Architecture

## High-level shape

```
                 ┌───────────────────┐        HTTP (JSON)        ┌────────────────────┐        spawn (local)      ┌────────────────────────┐
                 │  frontend (Vite)  │ ─────────────────────────▶│  backend (Express)  │ ─────────────────────────▶│ LIMSTESTING             │
                 │  React + TS       │◀──────── SSE stream ───── │  Node + TS          │◀──── stdout/stderr ────── │ (separate repository,   │
                 └───────────────────┘                            └─────────┬──────────┘                            │ Playwright CLI)         │
                                                                              │                                       └────────────────────────┘
                                                                    agents/playwrightRunner.service.ts
```

- **frontend/** — React SPA built with Vite. Talks to the backend only through `frontend/src/services/`. In dev, Vite proxies `/api/*` to the backend (see `frontend/vite.config.ts`) so there's no CORS friction locally.
- **backend/** — Express API. Organized by concern: `controllers/` (request handlers), `routes/` (route wiring), `middleware/`, `services/` (business logic), `config/`, `database/` (SQLite via `node:sqlite`), `utils/` (small shared helpers, e.g. `wordOverlap.ts`), `agents/` (LIMSTESTING execution + `runLogParser.ts`), `repository-analysis/` (Step 3, static parsing), `knowledge/` (Step 4, ingestion/retrieval), `ai/` (Step 5, AI orchestrator infrastructure), `bug-analysis/` (Step 6), `workflow-discovery/` (Step 7), `planner/` (Step 8), `healing/` (Steps 7 + 9), and still-forward-looking `worker/`, `report/` directories.
- **shared/** — `@enterprise-testing-portal/shared`, an npm workspace package for TypeScript types (and later, validation schemas/utilities) used by both frontend and backend, so the two never drift out of sync on data shapes.

## Why npm workspaces

`frontend`, `backend`, and `shared` are npm workspaces under a single root `package.json`. This gives a single `npm install`, lets `frontend`/`backend` import `shared` directly (`@enterprise-testing-portal/shared`), and keeps tooling (ESLint, Prettier, TypeScript) configured once at the root. See [plans/DECISIONS.md](../plans/DECISIONS.md) for the full reasoning.

## Request flow (current)

1. Frontend loads, `HomePage` calls `useHealthStatus()`.
2. The hook calls `services/health.ts`, which `GET`s `/api/health`.
3. In dev, Vite's proxy forwards that to `http://localhost:4000/api/health`.
4. Express routes it through `middleware/requestLogger` → `routes/health.routes.ts` → `controllers/health.controller.ts`, which returns a `HealthStatus` (the shared type).
5. The frontend renders the result via `HealthBadge`.

This is intentionally the simplest possible vertical slice — it exists to prove the whole chain (React → Vite proxy → Express → shared types) works, before any real domain logic is added.

## Second slice: backend-driven form config

The "Run Test" page (`RunTestPage` + `useTestConfig` + `services/testConfig.ts`) follows the identical pattern against `GET /api/test-config`, which is served by `backend/src/services/testConfig.service.ts`. The point of this slice is the same proof, applied to a form: option lists (products, modules, test types, browsers, environments) live in the backend and are never hardcoded in the frontend, so the UI never needs a code change to reflect a config change. Submitting the form assembles a `TestRunRequest` (shared type) but doesn't send it anywhere yet — there's no execution backend to receive it.

## Third slice: real execution against LIMSTESTING (`agents/playwrightRunner.service.ts`)

`POST /api/test-runs` is where the portal stops being a mock and starts actually running tests. The user has a separate, existing Playwright automation project on the same machine (`D:\ITDose\LIMSTESTING`, path configured via `LIMS_TESTING_PROJECT_PATH`) with real specs for Patient Registration, Employee Master, and Field Boy Master. The backend spawns the Playwright CLI as a child process in that project:

1. `RunTestPage` submits a `TestRunRequest`. `agents/playwrightRunner.service.ts` looks `moduleId`/`browser` up in fixed whitelist maps (`MODULE_SPEC_MAP`: `"patient-registration"`, `"employee-master"`, `"field-boy-master"` → their respective spec files; `BROWSER_PROJECT_MAP`: `"Chrome" → "chromium"`) — **never string-concatenated** into the command, since the request originates from a web form. `Regression` (if selected) runs the whole spec file; otherwise `Smoke` runs it filtered to `--grep=@smoke`.
2. `child_process.spawn("npx", ["playwright", "test", specFile, "--project=chromium", ...])` runs with `cwd` = the LIMSTESTING checkout. Only one run is allowed at a time (a second `POST` while one is active gets `409`) — concurrent Playwright processes would fight over LIMSTESTING's shared `auth/.auth-state.json`, `playwright-report/`, and `allure-results/`.
3. Every run and its full log are persisted to SQLite (`backend/src/database/`) as they happen — on start (`running`), per stdout/stderr line, and on completion (final status + exit code) — not just buffered in memory. A per-run Node `EventEmitter` still exists, but only for live pub-sub to connected SSE clients while a run is in-flight in the current process; it is never the source of truth for run state.
4. `GET /api/test-runs/:id/stream` replays the persisted log, then streams new lines live, then closes after a final `done` event. `GET /api/test-runs/:id` and `GET /api/test-runs` (paginated history) read straight from the database, so both an in-progress and a long-finished run are correctly retrievable — including after a backend restart.
5. The frontend (`useTestRunStream`) opens a plain `EventSource` against the stream endpoint — no new dependency on either side — and renders a live-scrolling log plus a running/passed/failed status badge. A separate `RunHistoryPage` (`useTestRunHistory` + `useTestRunDetail`) browses past runs and their full logs via the two new REST endpoints.

This was verified with real runs against the live UAT app (not mocked) for all three modules — see [plans/COMPLETED_TASKS.md](../plans/COMPLETED_TASKS.md) for the specifics, including a deliberate mid-run backend kill that confirmed the database write-through and the orphaned-run startup sweep both work correctly. A first Patient Registration attempt failed all 7 tests uniformly with "element not found" — not an integration bug, but LIMSTESTING's `auth/.auth-state.json` having gone stale; regenerating it via LIMSTESTING's own `scripts/auth/generate-auth-state.js` fixed it. Not every failure the portal reports is a regression — some are pre-existing, documented app defects (see LIMSTESTING's `docs/*-BugReport.md` files), which is why `RunTestPage` surfaces that caveat next to the result.

## Fourth slice: repository analysis (`repository-analysis/`, Step 3)

`POST /api/repository-analysis/snapshot` turns LIMSTESTING's own source into structured, queryable metadata — still no AI, purely static parsing:

1. `pageObjectParser.ts` reads `pages/*.page.js` line-by-line, matching `this.NAME = <rhs>;` assignments, classifying each by its first Playwright locator method (`getByLabel`/`getByRole`/`getByText`/`getByTestId`/`locator`), extracting the first string literal as the selector value, and flagging arrow-function right-hand-sides (e.g. `(centreName) => page.locator(...)`) as `dynamic-factory` since they can't be reduced to a static value.
2. `specParser.ts` reads `tests/*.spec.js` line-by-line, tracking the current `test.describe(...)` group and matching `test(...)`/`test.skip(...)` declarations. Title extraction captures everything up to the *matching* quote character (not just any quote), since real titles are frequently single-quoted with embedded double quotes.
3. `testDataParser.ts` reads `test-data/*.json` and produces a structural summary per top-level key (type, item/key count) rather than deep semantic parsing, since fixture shapes are non-uniform across modules.
4. `snapshotBuilder.ts` combines all three into one `RepositorySnapshot`, persisted to SQLite (`repository_snapshots`, payload stored as JSON) and served via `GET /api/repository-analysis/snapshot/latest` / `/:id`.

Verified against the real Patient Registration files: all 63 locators and all 99 real test cases (minus 14 that collapse into a single loop-generated source line — a documented, accepted limitation of static parsing) are captured correctly, including chained locators, dynamic-factory functions, and non-locator fields (`this.url`, `this.page`) correctly excluded. See `backend/src/repository-analysis/README.md`.

## Fifth slice: knowledge base (`knowledge/`, Step 4)

`POST /api/knowledge/ingest` builds `knowledge_entries` from two sources — still no AI:

1. `ingestion/snapshotIngester.ts` turns the latest `RepositorySnapshot` into `locator`/`test-case`/`test-data` entries.
2. `ingestion/markdownIngester.ts` walks LIMSTESTING's real `knowledge/<topic>/*.md` and `docs/*BugReport.md`/`*TestCases.md` files (via Node's built-in `fs.globSync`, no new dependency), splitting each file on `## ` headers so individual entries — e.g. one `BUG-PREG-008` defect — are independently retrievable rather than one giant blob per file.

`ingestKnowledgeBase.ts` requires a repository snapshot to already exist (`409` otherwise), then fully replaces `knowledge_entries` on every run. `retrieval/knowledgeRetriever.ts` is what the AI orchestrator's `contextBuilder` calls. Verified live: ingesting from the real LIMSTESTING checkout produces 409 entries, `?module=patient-registration&category=defect` surfaces all 12 real `BUG-PREG-*` defects as individually retrievable entries, and re-ingestion is idempotent (entry count stable across repeated calls). See `backend/src/knowledge/README.md`.

## Sixth slice: AI orchestrator (`ai/`, Step 5)

This is the first layer that talks to an external LLM. It's pure infrastructure — it has no opinion on what any specific agent does, since the specialized agents themselves (bug analysis, workflow discovery, etc.) start in Step 6:

1. `providers/AnthropicProvider.ts` implements a provider-agnostic `AIProvider` interface using `@anthropic-ai/sdk`, calling `client.beta.messages.create()` with the configured model (`AI_MODEL`, default `claude-opus-5`), adaptive thinking (`thinking: { type: "adaptive" }`), and server-side refusal fallback (`betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`) so a policy refusal is retried against a fallback model server-side rather than surfacing as a dead end.
2. `contextBuilder.ts` pulls bounded, relevant context: at most 10 knowledge entries (via `knowledge/retrieval`) and 5 recent execution summaries (via `agents/playwrightRunner.service.ts`'s `listRuns`), both from Step 2's run history and Step 4's knowledge base — this is where the "grounded, not hallucinated" requirement actually gets satisfied.
3. `promptBuilder.ts` assembles a system/user prompt from a `PromptTemplate` + the built `PromptContext` — structured assembly, not string concatenation.
4. `agentManager.ts`'s `dispatch({ agentType, task, module?, category? })` is the entry point a specialized agent (Step 6+) will call: template lookup → context → prompt → `aiService`.
5. `aiService.ts` calls the configured provider and writes exactly one `ai_call_logs` row per call — success, refusal, or failure alike — then converts any provider error into a typed `AIServiceError` (`503` if no API key is configured, `502` for a provider-side failure) so an AI outage can never crash the deterministic execution path.

`POST /api/ai/health` exercises this entire pipeline with a trivial task, which doubles as a real integration smoke test rather than a bare ping. No real `ANTHROPIC_API_KEY` was available during this build — verified live that the no-key path returns a clean `503` (not a crash), that it's correctly logged, and that the backend stays healthy afterward; **the live round-trip LLM call itself is unverified**, pending a real key (see [plans/KNOWN_ISSUES.md](../plans/KNOWN_ISSUES.md)). See `backend/src/ai/README.md`.

## Seventh slice: Bug Analysis Agent (`bug-analysis/`, Step 6)

The first specialized agent, and the lowest-risk: read-only, produces a report for a human, never changes what a test does. `bugAnalysisAgent.analyzeRun(testRunId)` parses the run's log via a new shared `agents/runLogParser.ts` (Playwright "list"-reporter format, grounded against a real captured failure — see below), then for each failed test:

1. **Stale-auth check** (`runLogParser.looksLikeStaleAuthPattern`) — a uniform failure across ≥85% of the run with ≥2 distinct locator-not-found failures is reported as that pattern for every affected test, not as N independent findings.
2. **Known-defect fast path** (`knownDefectMatcher.ts`) — conservative keyword-overlap against Step 4's `defect`-category knowledge, anchored on the *title* (short, specific) with the free-text *content* only a small tie-breaking boost. A strong match (≥3 real overlapping title words) skips the LLM entirely — no `ai_call_logs` row.
3. **Full LLM analysis** otherwise, via `dispatch("bug-analysis", ...)`, expecting JSON; a provider failure degrades to a clearly-labeled "AI analysis unavailable" result rather than failing the request.

`agents/runLogParser.ts` also implements `isLocatorNotFoundFailure` — the load-bearing distinction between "the element was never found" (real locator problem) and "the element was found repeatedly but an assertion about it kept failing" (genuine app defect), reused as-is by Step 9. Verified against the real captured `PREG-P-005` failure (an assertion mismatch that must *never* trigger a locator-failure path) and, after two live-verification bugs were found and fixed, a synthetic RateType-shaped failure correctly matches the real `BUG-PREG-001` entry. See `backend/src/bug-analysis/README.md`.

## Eighth slice: Workflow Discovery (`workflow-discovery/` + `healing/domExplorer.ts`, Step 7)

The first step that drives the live UAT app directly, outside LIMSTESTING's own reviewed suite. `healing/domExplorer.ts` (shared with Step 9 per the roadmap's folder-ownership plan) opens one authenticated Playwright session (library API, not the CLI — reuses LIMSTESTING's `auth/.auth-state.json`) and captures URL/title/ARIA snapshot/interactive-element inventory/screenshot. `DomExplorerSession.assertSafeToClick()` is a hard, code-level block on ever clicking a submit/save-shaped locator — the primary non-destructive safeguard, not left as a convention.

`workflowWalker.ts` drives a hardcoded, non-destructive step sequence for `patient-registration` (the only module with existing documented workflow to validate against) — filling fields, opening/observing the RateType dropdown exactly the way the real page object's own `getRateTypeOptions()` does (never selecting an option, since that currently crashes the app per `BUG-PREG-008`). `workflowSummarizer.ts` is the only AI-dependent part (a prose narrative via `dispatch("workflow-summary", ...)`); its failure returns `null`, never failing the underlying discovery run. `discoveryRunner.ts` persists to `workflow_discovery_runs`, pushes the map into `knowledge_entries` (`sourceType="discovered"`), and implements a keyword-overlap comparison against the documented `PatientJourney.md` entries.

Verified live against the real UAT app: an 8-step capture (exceeding `PatientJourney.md`'s 5 documented steps), confirmed via a real Old-Patient-Search zero-result crash (`BUG-PREG-010`) that no record was created under the typed-but-never-submitted name, and a correct comparison result (agreement on reachable steps, `documented-only` on the steps `BUG-PREG-008` currently blocks — Booking/Payment/Reprint). See `backend/src/workflow-discovery/README.md`.

## Ninth slice: Test Planner Agent (`planner/`, Step 8)

Turns a goal + module into a human-reviewed `TestPlan` — never code, never auto-committed. `testPlannerAgent.generatePlan(goal, module)` calls `dispatch("test-planning", ...)` (context assembled by `ai/contextBuilder` from all of Steps 3/4/7's output for the module) expecting a JSON array of scenarios; unlike Step 6/7, a plan has no partial value without a real LLM response, so an AI failure surfaces as a real `503`/`502`, not a degraded result. Every scenario is checked against Step 3's real existing test-case titles (`utils/wordOverlap.ts`, a new shared utility factoring out the calibration lessons from Step 6's matcher) and flagged `duplicatesExistingTestId` on a strong match. `planExport.ts` only ever includes `reviewStatus: "approved"` scenarios, grouped by category to mirror LIMSTESTING's `test-design/<Module>/<Category>.md` convention — enforced in code. Verified live (context assembly and dedup directly against real snapshot data; approval/export gating driven through the real API against a directly-seeded plan, since generation itself needs a real key). See `backend/src/planner/README.md`.

## Tenth slice: Self-Healing (`healing/`, Step 9)

**The highest-risk step in this roadmap** — the only one that can change what a test does (a confidence-gated retry) or write to LIMSTESTING's own source (`apply`). Implements the architecture proposal's Appendix A exactly:

1. `locatorFailureClassifier.ts` distinguishes a real locator failure from an assertion failure and the stale-auth pattern, reusing Step 6's exact evidence-shape reasoning.
2. On a locator failure: a live `domExplorer` capture of the current page, plus Step 4's locator knowledge, feed `dispatch("locator-healing", ...)` for candidate selectors with confidence scores (`confidenceScorer.ts` clamps/sorts them).
3. `retryRunner.ts` — **not** a full CLI test re-run with locator substitution (LIMSTESTING's CLI-spawned tests have no runtime override hook without editing source); instead a live, isolated check via `domExplorer` of the one thing that actually determines whether a fix works: does the candidate resolve to exactly one visible element right now. Only above the configurable threshold (`healing_config`, default 0.75) does this check even run.
4. Every attempt — any classification, any outcome — persists a complete `HealingReport` (the audit-trail requirement), gated `pending → approved/rejected → applied` with `apply` hard-blocked server-side unless already `approved`.
5. `applyHealing.ts` performs one precise, targeted string replacement of a single locator's selector value — never a full-file rewrite — so the diff stays minimal and reviewable.

Verified live end-to-end against a real, deliberately-broken locator (a standalone scratch page object/spec added to LIMSTESTING, never touching real coverage — per that step's own testing checklist): the real classifier correctly separated the real `PREG-P-005` assertion failure (no healing attempt) from the scratch scenario's genuine locator failure; `retryWithCandidate` was verified directly against real good/bad/ambiguous selectors; and the full `approve → apply` pipeline produced a real, single-line, git-diffable change to the scratch file that was confirmed to actually fix the originally-failing test on re-run. No real `ANTHROPIC_API_KEY` was available, so the AI-sourced candidate step itself was bypassed for this demo (a manually-curated, live-verified candidate was seeded directly) — every other stage is fully real. `agents/playwrightRunner.service.ts` was **not** modified — `retryRunner.ts`'s DOM-check approach doesn't need the "isolated retry hook" the step doc originally envisioned there; see `plans/DECISIONS.md`. See `backend/src/healing/README.md`.

## Where the platform is still headed

`worker/` and `report/` remain unimplemented placeholders. Step 10 (Enterprise Features — auth/RBAC, encrypted secrets, audit/AI-decision logging, approval workflows, Executive Dashboard) is the only step left in `docs/implementation-plan/`.
