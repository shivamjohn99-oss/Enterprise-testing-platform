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
- **backend/** — Express API. Organized by concern: `controllers/` (request handlers), `routes/` (route wiring), `middleware/`, `services/` (business logic), `config/`, `database/`, plus `agents/` (now implemented — see below), and still-forward-looking `planner/`, `worker/`, `report/`, `knowledge/` directories.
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

`POST /api/test-runs` is where the portal stops being a mock and starts actually running tests. The user has a separate, existing Playwright automation project on the same machine (`D:\ITDose\LIMSTESTING`, path configured via `LIMS_TESTING_PROJECT_PATH`) with a real spec for Patient Registration. The backend spawns the Playwright CLI as a child process in that project:

1. `RunTestPage` submits a `TestRunRequest`. `agents/playwrightRunner.service.ts` looks `moduleId`/`browser` up in fixed whitelist maps (`"patient-registration" → tests/PatientRegistration.spec.js`, `"Chrome" → "chromium"`) — **never string-concatenated** into the command, since the request originates from a web form. `Regression` (if selected) runs the whole spec file; otherwise `Smoke` runs it filtered to `--grep=@smoke`.
2. `child_process.spawn("npx", ["playwright", "test", specFile, "--project=chromium", ...])` runs with `cwd` = the LIMSTESTING checkout. Only one run is allowed at a time (a second `POST` while one is active gets `409`) — concurrent Playwright processes would fight over LIMSTESTING's shared `auth/.auth-state.json`, `playwright-report/`, and `allure-results/`.
3. Each run gets an in-memory record (id, status, buffered log lines, a Node `EventEmitter`). `GET /api/test-runs/:id/stream` is a Server-Sent-Events endpoint: replays the buffer, then streams new stdout/stderr lines live, and closes after a final `done` event (status + exit code).
4. The frontend (`useTestRunStream`) opens a plain `EventSource` against that endpoint — no new dependency on either side — and renders a live-scrolling log plus a running/passed/failed status badge.

This was verified with a real run against the live UAT app (not mocked): 7 `@smoke`-tagged tests, 6 passed, 1 genuine failure (`PREG-P-005`, a real app defect — VisitType's control doesn't default to "Home Collection"), streamed live end-to-end. A first attempt failed all 7 tests uniformly with "element not found" — not an integration bug, but LIMSTESTING's `auth/.auth-state.json` having gone stale; regenerating it via LIMSTESTING's own `scripts/auth/generate-auth-state.js` fixed it. Not every failure the portal reports is a regression — some are pre-existing, documented app defects (see LIMSTESTING's `docs/PatientRegistration-BugReport.md`), which is why `RunTestPage` surfaces that caveat next to the result.

## Where the platform is still headed

`planner/`, `worker/`, `report/`, `knowledge/` remain unimplemented placeholders. As more modules are wired up the way Patient Registration was, expect `MODULE_SPEC_MAP` to grow, and eventually `planner/` to decide *what* to run rather than a human picking it from a form.
