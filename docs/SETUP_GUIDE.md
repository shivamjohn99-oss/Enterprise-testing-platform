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
| `frontend/.env`          | `VITE_API_BASE_URL`           | `http://localhost:4000`         | Backend base URL for non-proxied calls     |

### Prerequisites for running real tests (LIMSTESTING integration)

`POST /api/test-runs` spawns the Playwright CLI inside whatever `LIMS_TESTING_PROJECT_PATH` points at. Before pressing "Run Test" for real:

1. That checkout must already have `npm install` run (so `npx playwright test` resolves).
2. It needs a valid, **non-expired** `auth/.auth-state.json`. If a run fails every single test with "element not found" style errors, the session has likely expired — regenerate it from inside the LIMSTESTING checkout: `node scripts/auth/generate-auth-state.js`, then try again. This isn't a portal bug; it's how that project's login-session caching works.
3. Only one run is allowed at a time — the portal returns `409` if you try to start a second one while the first is still going.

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
