# Activity Log

Timestamped record of every significant action taken in this repository. Newest entries at the bottom of each day's section.

## 2026-07-31

**06:52** — Created full top-level and nested folder skeleton (`frontend/src/*`, `backend/src/*`, `shared/src`, `docs/`, `logs/`, `plans/`, `architecture/`, `knowledge/`, `prompts/`, `api/`, `scripts/`, `assets/`).
Reason: Establish the required project structure before any code.

**06:53** — Created root `package.json` (npm workspaces: frontend, backend, shared), `tsconfig.base.json`, `.gitignore`, `.editorconfig`; ran `git init`.
Reason: Monorepo tooling foundation + version control.

**06:54** — Created `shared/package.json`, `shared/tsconfig.json`, `shared/src/index.ts` (`HealthStatus` type).
Reason: Shared TypeScript package so frontend and backend never drift on data shapes.

**06:55** — Scaffolded frontend via `npm create vite@latest frontend -- --template react-ts`; had to first delete the empty `frontend/` skeleton since `create-vite` refuses to run non-interactively into a non-empty directory.
Reason: Official Vite tooling for a correctly configured React + TS app.

**06:58** — Removed Vite's demo assets/oxlint config (`react.svg`, `vite.svg`, `hero.png`, `App.css`, `icons.svg`, `favicon.svg`, `.oxlintrc.json`); recreated required `src/{components,pages,hooks,services,types,styles,utils}` folders.
Reason: This project uses ESLint (per spec), not the template's default oxlint; demo assets aren't needed.

**07:00** — Built the frontend health-check vertical slice: `services/health.ts`, `types/api.ts` (`ApiState<T>`), `hooks/useHealthStatus.ts`, `components/HealthBadge.tsx`, `pages/HomePage.tsx`; rewrote `App.tsx`, `main.tsx`, `index.html`, `src/styles/index.css`; configured `vite.config.ts` dev-server proxy (`/api` → `http://localhost:4000`); added `frontend/.env.example`.
Reason: Prove the scaffold works end-to-end, not just structurally.

**07:02** — Created backend: `package.json`, `tsconfig.json`, `src/config/env.ts`, `src/middleware/{requestLogger,errorHandler}.ts`, `src/controllers/health.controller.ts`, `src/routes/{health.routes,index}.ts`, `src/app.ts`, `src/server.ts`; added placeholder `README.md`s in `agents/`, `planner/`, `worker/`, `report/`, `knowledge/`; added `backend/.env.example`.
Reason: Working Express + TypeScript backend with a real `/api/health` endpoint, plus the forward-looking structure for the future Playwright-orchestration layer.

**07:03** — Created root `eslint.config.js` (flat config, React overrides for frontend, Node globals for backend), `.prettierrc.json`, `.prettierignore`.
Reason: Required code-quality tooling (ESLint + Prettier) per spec.

**06:53–06:55** — `npm install` at root failed twice on peer-dependency conflicts: `eslint@10` vs. `eslint-plugin-react`'s `<=9.7` peer range, then `typescript@7` vs. `typescript-eslint`'s `<6.1.0` peer range.
Reason logged: latest published majors of both tools are ahead of what the ESLint plugin ecosystem currently supports.

**06:55** — Pinned `eslint`/`@eslint/js` to `^9.39.5` and `typescript` to `^6.0.3` in root `package.json`; `npm install` succeeded (392 packages).
Reason: Working, correctly peer-resolved install instead of a forced/broken one. Recorded in `plans/DECISIONS.md`.

**06:56** — Approved `esbuild@0.28.1`'s install script via `npm approve-scripts esbuild`.
Reason: Required for Vite's bundled esbuild binary to install correctly; esbuild is a trusted, widely-used package.

**06:56–06:58** — `npm run lint` failed once (`no-unused-vars` on `errorHandler`'s required-but-unused `_next` param); fixed by adding an `argsIgnorePattern: "^_"` rule override in `eslint.config.js`. Added `"type": "module"` to root `package.json` to silence an ESM warning.
Reason: Express error middleware requires exactly 4 parameters even when the last isn't used.

**06:58** — `npm run build` (shared → backend → frontend) failed once with TS5095/TS5109 — Vite's generated `tsconfig.node.json` (`module: "nodenext"`) conflicted with `tsconfig.base.json`'s `moduleResolution: "Bundler"`. Fixed by removing `module`/`moduleResolution` from the shared base config and setting them per-package instead (`backend/tsconfig.json` and `shared/tsconfig.json` now set `NodeNext` explicitly; the Vite-generated configs keep their own bundler settings).
Reason logged in `plans/LEARNINGS.md`.

**07:04** — Verified `npm run lint` and `npm run build` both pass cleanly across all three workspaces.

**07:04** — Started backend dev server (`npm run dev:backend`), confirmed `GET http://localhost:4000/api/health` returns a live `HealthStatus` JSON payload.

**07:04–07:05** — Started frontend dev server (`npm run dev:frontend`), confirmed `http://localhost:5173/api/health` is correctly proxied to the backend, and the page HTML serves correctly. Stopped both dev server processes afterward (via `taskkill` on their listening PIDs, since they were started as detached background shell jobs).

**07:05** — Ran `npx prettier --write .`; reformatted 5 files to match the project's Prettier config. Re-ran `npm run lint` to confirm still clean.

**07:06–07:15** — Wrote the full documentation set: root `README.md`; `docs/{PROJECT_OVERVIEW,ARCHITECTURE,ROADMAP,TASKS,CHANGELOG,SETUP_GUIDE,FOLDER_STRUCTURE,CODING_STANDARD,API_DESIGN,UI_DESIGN}.md`; purpose `README.md`s for `architecture/`, `knowledge/`, `prompts/`, `api/`, `scripts/`, `assets/`; `api/openapi.yaml` stub covering `/api/health`.
Reason: Required documentation set per spec, written with real project-specific content rather than placeholders.

**07:15–07:20** — Wrote the full `plans/` tracking system: `MASTER_PLAN.md`, `TODAY_PLAN.md`, `CURRENT_TASK.md`, `NEXT_TASK.md`, `COMPLETED_TASKS.md`, `DECISIONS.md` (10 decisions), `KNOWN_ISSUES.md` (3 issues), `LEARNINGS.md` (3 learnings).
Reason: Required self-updating planning system per spec.

**07:20** — Wrote this file (`logs/activity-log.md`), covering the full session from folder creation through documentation.

**07:25** — User provided a set of form field labels (Product/Module/Test Type/Browser/Environment/Run Test) with no further instruction. Asked two clarifying questions via `AskUserQuestion` before building: (1) scope — frontend UI only vs. UI + backend stub vs. contract only; (2) whether option lists should be hardcoded or backend-driven. User chose "frontend UI only" + "backend-driven from the start."
Reason: The message was ambiguous enough (could have meant a UI mockup, an API payload spec, or literal instructions to trigger a run) that guessing wrong would mean rebuilding.

**07:26** — Added shared types `ModuleOption`, `ProductOption`, `TestConfig`, `TestRunRequest` to `shared/src/index.ts`.
Reason: Types crossing the frontend/backend boundary belong in `shared/` per `docs/CODING_STANDARD.md`.

**07:27** — Built backend `GET /api/test-config`: `services/testConfig.service.ts` (static config matching exactly the fields given: LIMS/Patient Registration, Smoke/Regression, Chrome, UAT), `controllers/testConfig.controller.ts`, `routes/testConfig.routes.ts`, mounted in `routes/index.ts`. Removed the now-unneeded `.gitkeep` from `backend/src/services/`.
Reason: User chose backend-driven config over frontend constants.

**07:29** — Built frontend: `services/testConfig.ts`, `hooks/useTestConfig.ts` (mirrors the `useHealthStatus` pattern), `pages/RunTestPage.tsx` (Product → Module cascading select, Test Type checkboxes, Browser/Environment selects, submit renders the assembled payload). Added simple tab-state nav (`Home` / `Run Test`) to `App.tsx` — no routing library added, since that's a bigger open decision (see `plans/DECISIONS.md`). Extended `styles/index.css` with nav/form styles.

**07:31** — `npm run lint` and `npm run build` both verified clean across all three workspaces after the new feature.

**07:32** — Started backend dev server, confirmed `GET http://localhost:4000/api/test-config` returns the expected config JSON. Started frontend dev server, confirmed the same endpoint is correctly proxied through Vite at `http://localhost:5173/api/test-config`.

**07:33–07:40** — Verified the UI itself, not just the API: since `chromium-cli` wasn't available in this environment, installed `playwright-core` in the scratchpad (not the project) and drove the system's existing Chrome install (`C:\Program Files\Google\Chrome\Application\chrome.exe`) headlessly — navigated to the app, clicked the "Run Test" tab, filled Product=LIMS, Module=Patient Registration, Test Type=Smoke, Browser=Chrome, Environment=UAT, submitted, and confirmed the rendered payload matched exactly. Checked console errors: only an unrelated pre-existing `/favicon.ico` 404 (confirmed via direct `curl`), no functional errors. Screenshots captured and reviewed.
Reason: Per project rules, UI changes must be exercised in a real browser, not just typechecked, before being reported complete.

**07:41** — Stopped both dev servers (`taskkill` on their listening PIDs).

**07:42–07:50** — Updated documentation for the new feature: `docs/API_DESIGN.md` (new endpoint row + note on the not-yet-built `POST /api/test-runs`), `api/openapi.yaml` (added `/api/test-config` path + schemas), `docs/UI_DESIGN.md` (two-page state, backend-driven-options convention), `docs/ARCHITECTURE.md` (second vertical-slice section), `docs/CHANGELOG.md`, `docs/TASKS.md`.
Reason: Required per-step documentation update rule.

**07:50–07:55** — Updated the `plans/` tracking system: `plans/DECISIONS.md` (+2 decisions: backend-driven config, tab-state nav over a router), `plans/CURRENT_TASK.md`, `plans/NEXT_TASK.md`, `plans/COMPLETED_TASKS.md`.

**07:55** — Appended this section to `logs/activity-log.md`.

**09:00** — User asked how to connect the portal to their existing LIMS testing project already in their workspace, so pressing "Run" for Patient Registration actually starts a real run. Explored `D:\ITDose\LIMSTESTING` directly (read-only): `package.json`, `playwright.config.js`, `tests/PatientRegistration.spec.js`, `scripts/auth/generate-auth-state.js`, prior run output in `reports/PatientRegistration-run-output.txt`.
Findings logged: real spec exists (99 tests, ~15 min full run, no existing `@smoke`/`@regression` tags anywhere in the repo), `baseURL` hardcoded to UAT, `chromium`/`firefox`/`webkit` projects, session auth via `auth/.auth-state.json`, no existing HTTP API to call into — CLI only.

**09:10** — Entered plan mode given the architectural scope (cross-repo execution, new endpoint that shells out, several genuinely open UX/design questions). Asked two clarifying questions via `AskUserQuestion`: (1) how to handle Smoke/Regression given no tags exist — user chose to add real `@smoke` tags to a subset of `PatientRegistration.spec.js` rather than ignore the distinction; (2) progress UX for a ~15-minute run — user chose live-streaming over polling.

**09:15** — Wrote and got approval on a plan: backend spawns the Playwright CLI as a child process (whitelist-mapped, never string-concatenated), one run at a time, SSE streaming via a per-run `EventEmitter`, `@smoke` tags added to LIMSTESTING's spec.

**09:20** — In `D:\ITDose\LIMSTESTING\tests\PatientRegistration.spec.js`: appended ` @smoke` to the titles of the 7 `PREG-P` (Positive / UI Inventory) tests only — no test logic touched. Verified via `npx playwright test --list --grep @smoke` (21 = 7 tests × 3 browser projects) and `--project=chromium --list` (99 total, 7 smoke).
Reason: User's explicit choice, so "Smoke" is a real fast subset instead of a no-op label on the full 15-minute suite.

**09:25** — Added `TestRunStatus`/`TestRun` to `shared/src/index.ts`.

**09:27** — Added `LIMS_TESTING_PROJECT_PATH` to `backend/src/config/env.ts` and both `.env`/`.env.example`.

**09:30** — Built `backend/src/agents/playwrightRunner.service.ts`: `MODULE_SPEC_MAP`/`BROWSER_PROJECT_MAP` whitelists, in-memory run registry, `startRun()` (spawn + single-run lock), `getRun`/`getRunLog`/`getRunEmitter`. Updated `backend/src/agents/README.md` from placeholder to describe what's actually implemented.

**09:35** — Built `backend/src/controllers/testRuns.controller.ts` (`postTestRun`, `streamTestRun` — SSE headers, buffered replay + live subscribe + heartbeat) and `backend/src/routes/testRuns.routes.ts`, mounted at `/api/test-runs` in `routes/index.ts`.

**09:40** — Built frontend: `services/testRuns.ts`, `hooks/useTestRunStream.ts` (native `EventSource`), rewrote `pages/RunTestPage.tsx` to actually start a run and stream into a log panel + status badge instead of displaying a static payload. Extended `styles/index.css` (log panel, status badges).

**09:45** — `npm run lint` failed twice: `react-hooks/set-state-in-effect` in `useTestRunStream.ts` (fixed by moving the per-`runId` state reset to a render-phase adjustment instead of inside the effect body — React's documented pattern for this) and `react/no-unescaped-entities` in `RunTestPage.tsx` (escaped an apostrophe). Re-ran lint clean.

**09:48** — `npm run build` failed in the backend: `req.params.id` typed as `string | string[] | undefined` under this project's strict tsconfig, plus a closure-narrowing gap on `emitter`. Fixed with an explicit `typeof id !== "string"` guard and re-binding `emitter` to a new `const` after the null check so TypeScript's narrowing holds inside the SSE event-handler closures. Rebuilt clean across all three workspaces.

**09:52** — Live-tested `POST /api/test-runs` directly via `curl` against the already-running dev backend. First attempt: `500 { "error": "spawn EINVAL" }` — spawning `npx.cmd` without `shell: true` doesn't work reliably on this Windows/Node setup. Fixed: `spawn("npx", args, { cwd, shell: process.platform === "win32" })`. While fixing, also caught and fixed a related bug: the synchronous spawn failure had left the single-run lock (`activeRunId`) permanently stuck, since it was set before the fallible `spawn()` call — wrapped that call in try/catch to clear the lock on failure. Logged both in `plans/LEARNINGS.md` and `plans/DECISIONS.md`.

**09:55** — Re-triggered the smoke run via `curl`, streamed it via `GET /api/test-runs/:id/stream`. Result: **all 7 tests failed**, every failure "element not found" on unrelated locators (first-name input, title select, a button, a search box) — diagnosed as a stale LIMSTESTING login session, not a portal bug (`auth/.auth-state.json` was 3 days old). Regenerated it via LIMSTESTING's own `node scripts/auth/generate-auth-state.js`, then re-ran: **6 passed, 1 genuine failure** (`PREG-P-005`: VisitType's control shows "VisitType" placeholder instead of defaulting to "Home Collection") — a real, isolated app-level finding, streamed live end-to-end with correct final status/exit code.

**10:00** — Verified the actual browser UI (not just the API): drove the running frontend headlessly via the same `playwright-core` + system Chrome approach used previously, submitted a Smoke run for LIMS/Patient Registration/Chrome/UAT, confirmed the form locks and shows "RUNNING" with live log content while in progress, then unlocks and shows a "FAILED" badge (the one real failure) once done. Only console error: the same unrelated pre-existing favicon 404. Screenshots captured and reviewed.
Reason: Per project rules, UI changes must be exercised in a real browser before being reported complete — and this specifically proves the SSE stream renders correctly, not just that the backend produces valid events.

**10:10–10:25** — Updated documentation: `docs/ARCHITECTURE.md` (new "real execution" section, updated diagram), `docs/API_DESIGN.md` + `api/openapi.yaml` (`POST /api/test-runs`, SSE stream endpoint, new schemas), `docs/SETUP_GUIDE.md` (`LIMS_TESTING_PROJECT_PATH`, LIMSTESTING prerequisites incl. the stale-auth gotcha), `docs/UI_DESIGN.md`, `docs/CHANGELOG.md`, `docs/TASKS.md`.

**10:25–10:35** — Updated `plans/`: `DECISIONS.md` (+5), `KNOWN_ISSUES.md` (+3), `LEARNINGS.md` (+4), `CURRENT_TASK.md`, `NEXT_TASK.md`, `COMPLETED_TASKS.md`.

**10:35** — Appended this section to `logs/activity-log.md`.
