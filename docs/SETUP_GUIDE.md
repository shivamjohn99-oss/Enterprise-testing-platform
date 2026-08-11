# Setup Guide

## Prerequisites

- Node.js >= 18 (developed against Node 24)
- npm >= 9 (developed against npm 11, which supports workspaces)

## First-time setup

```bash
git clone <this-repo>
cd "enterprise testing platform"
npm install
```

`npm install` at the root installs dependencies for all three workspaces (`frontend`, `backend`, `shared`) in one pass, because of npm workspaces.

### Environment files

Copy the example env files and adjust if needed (defaults work out of the box for local dev):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

| File                    | Variable                     | Default                        | Purpose                                   |
| ------------------------ | ----------------------------- | -------------------------------- | ------------------------------------------ |
| `backend/.env`           | `PORT`                        | `4000`                          | Port the Express server listens on         |
| `backend/.env`           | `NODE_ENV`                    | `development`                   | Standard Node environment flag             |
| `backend/.env`           | `CORS_ORIGIN`                 | `http://localhost:5173`         | Allowed origin for the frontend dev server |
| `backend/.env`           | `LIMS_TESTING_PROJECT_PATH`   | `D:\ITDose\LIMSTESTING`         | Absolute path to a local LIMSTESTING checkout. Required for `POST /api/test-runs`. |
| `backend/.env`           | `LIMS_TESTING_BASE_URL`       | `http://pacific-uat.itdoseinfo.com:8088` | The UAT URL `domExplorer.ts` (Steps 7/9) navigates to for live browser sessions — matches LIMSTESTING's own `playwright.config.js` `baseURL`. |
| `backend/.env`           | `DATABASE_PATH`               | `data/portal.db`                | Where the portal's SQLite database lives (run history, repository snapshots, knowledge entries, AI call logs). Relative paths resolve from `backend/`'s working directory. |
| `backend/.env`           | `ANTHROPIC_API_KEY`           | _(unset)_                       | Claude API key for the AI orchestrator (Step 5). Leave unset to run without live AI calls — `POST /api/ai/health` returns a clean `503` instead of a crash. Never commit a real value. |
| `backend/.env`           | `AI_MODEL`                    | `claude-opus-5`                 | Claude model used by `ai/providers/AnthropicProvider.ts`. |
| `backend/.env`           | `AI_MAX_TOKENS`               | `4096`                          | Max output tokens per AI call. |
| `backend/.env`           | `AI_TIMEOUT_MS`                | `60000`                         | Per-request timeout (ms) for the Anthropic SDK client. |
| `frontend/.env`          | `VITE_API_BASE_URL`           | `http://localhost:4000`         | Backend base URL for non-proxied calls     |

### Prerequisites for running real tests (LIMSTESTING integration)

`POST /api/test-runs` spawns the Playwright CLI inside whatever `LIMS_TESTING_PROJECT_PATH` points at. Before pressing "Run Test" for real:

1. That checkout must already have `npm install` run (so `npx playwright test` resolves).
2. It needs a valid, **non-expired** `auth/.auth-state.json`. If a run fails every single test with "element not found" style errors, the session has likely expired — regenerate it from inside the LIMSTESTING checkout: `node scripts/auth/generate-auth-state.js`, then try again. This isn't a portal bug; it's how that project's login-session caching works.
3. Only one run is allowed at a time — the portal returns `409` if you try to start a second one while the first is still going.

### Run history storage

Every run is persisted to a local SQLite file (`backend/data/portal.db` by default — created automatically on first backend start, git-ignored) using Node's built-in `node:sqlite` module. No database server to install, and no new npm dependency was needed. History survives a backend restart; browse it via the portal's "History" tab or `GET /api/test-runs`.

### Repository analysis, knowledge base, and AI orchestrator (Steps 3–5)

`POST /api/repository-analysis/snapshot` and `POST /api/knowledge/ingest` need only `LIMS_TESTING_PROJECT_PATH` (already required above) — no AI, no API key. Typical order: create a snapshot, then ingest the knowledge base (ingestion requires a snapshot to already exist, `409` otherwise).

`POST /api/ai/health` additionally needs `ANTHROPIC_API_KEY` set to a real Claude API key. Without one, it returns a clean `503` — useful for confirming the rest of the stack works before wiring up a real key. Get a key from the [Anthropic Console](https://console.anthropic.com/) and set it in `backend/.env` — never commit it.

### Specialized agents (Steps 6–9)

`POST /api/test-runs/:id/analyze` (Bug Analysis), `POST /api/workflow-discovery/run` (Workflow Discovery), `POST /api/test-plans` (Test Planner), and `POST /api/test-runs/:id/heal/:testCaseId` (Self-Healing) all need a repository snapshot + ingested knowledge base to exist first (same prerequisite as any AI-grounded feature). Steps 7 and 9 additionally drive a real, live browser session (via the `playwright` package — browsers are expected to already be cached at the OS-standard `ms-playwright` location, typically already true if LIMSTESTING itself has ever run `npx playwright install`) against `LIMS_TESTING_BASE_URL`, reusing LIMSTESTING's own `auth/.auth-state.json` — the same session Step 2's execution already depends on, with the same staleness risk (see above).

Bug Analysis and Test Planning need `ANTHROPIC_API_KEY` for their non-fast-path/full-generation behavior; without a key they degrade gracefully (Bug Analysis) or return a clean `503` (Test Planning — a plan has no partial value without a real LLM response). Self-Healing's classification, DOM capture, confidence gating, retry check, and `apply` write-back all work identically with or without a key — only candidate *generation* needs one.

## Running the project

```bash
npm run dev              # runs frontend + backend together
npm run dev:frontend     # frontend only, http://localhost:5173
npm run dev:backend      # backend only, http://localhost:4000
```

Open `http://localhost:5173` — the home page should show a green "ok" badge sourced live from the backend's `/api/health` endpoint.

## Building

```bash
npm run build   # builds shared, then backend, then frontend, in that order
```

## Code quality

```bash
npm run lint          # ESLint across frontend + backend
npm run lint:fix       # ESLint with auto-fix
npm run format         # Prettier, writes changes
npm run format:check   # Prettier, check only (useful in CI)
```
