# Step 1 — Foundation

> **Status: substantially complete.** This document exists to record what "done" means for this step and to close the small remaining gaps — not to re-plan work that's already built and verified.

---

# Goal

Establish the enterprise portal itself — the React/Express monorepo, tooling, and folder structure everything else in this roadmap builds on — as a production-ready, lintable, buildable project, independent of any test-execution or AI capability.

---

# Objectives

- A working monorepo (`frontend`, `backend`, `shared`) installable with one `npm install`.
- A minimal, provably-working request path from frontend to backend (proves the wiring, not a real feature).
- Consistent tooling (TypeScript, ESLint, Prettier) enforced across the whole codebase.
- The folder shape every later step will build into already in place, including placeholders for capabilities not yet implemented.

---

# Features

- npm-workspaces monorepo root.
- React + Vite + TypeScript frontend with a `src/` layout (`components/`, `pages/`, `hooks/`, `services/`, `types/`, `styles/`, `utils/`, `assets/`).
- Express + TypeScript backend with a layered `src/` (`controllers/`, `routes/`, `middleware/`, `services/`, `config/`, `database/`, `utils/`, `types/`, plus the forward-looking `agents/`, `planner/`, `worker/`, `report/`, `knowledge/`).
- Shared TypeScript package for cross-cutting types.
- `GET /api/health` vertical slice proving frontend ↔ backend connectivity.
- ESLint (flat config) + Prettier, applied consistently.

---

# Folder changes

Already exists — no changes required for this step. See `docs/FOLDER_STRUCTURE.md` in the portal repo for the full annotated tree. For reference, the top-level shape:

```
frontend/src/{components,pages,hooks,services,types,styles,utils,assets}
backend/src/{controllers,routes,middleware,services,agents,planner,worker,report,knowledge,config,database,utils,types}
shared/src
```

---

# APIs

| Method | Path | Status |
| --- | --- | --- |
| GET | `/api/health` | Implemented |

No new APIs for this step.

---

# Database changes

None. `backend/src/database/` exists as an empty placeholder — the first real schema decision happens no earlier than Step 2's persistence work.

---

# UI changes

None beyond what exists (a home page showing live backend health).

---

# Backend changes

None beyond what exists.

---

# Sequence Diagram

```
Browser → Vite dev server (proxies /api/*) → Express (/api/health)
        ← HealthStatus JSON ←────────────────────────────┘
```

---

# Data Flow

1. Frontend loads, calls `useHealthStatus()`.
2. `services/health.ts` issues `GET /api/health`.
3. Vite's dev-server proxy forwards it to the Express backend.
4. `controllers/health.controller.ts` returns `{ status, service, timestamp }` (the shared `HealthStatus` type).
5. Frontend renders a status badge from the response.

---

# Dependencies

None — this is the root of the dependency graph.

---

# Acceptance Criteria

- [x] `npm install` at the root succeeds and installs all three workspaces.
- [x] `npm run lint` passes with zero errors.
- [x] `npm run build` succeeds for `shared`, `backend`, and `frontend`, in that order.
- [x] `npm run dev` starts both dev servers; the frontend shows a live "ok" status sourced from the real backend response.
- [x] Every folder in the agreed structure exists, including placeholders, each with a short `README.md` explaining its future purpose where the name alone isn't self-explanatory.

---

# Testing Checklist

- [x] Fresh-clone install verified (`npm install` from a clean `node_modules`).
- [x] Lint verified clean.
- [x] Build verified clean across all three workspaces.
- [x] Manual browser verification of the health-check page (not just an API curl) — done via a scripted headless-Chrome pass, screenshots reviewed.

---

# Risks

- **Low.** This step is infrastructure with no business logic. The main historical risk (already resolved) was toolchain version skew — `eslint`/`typescript` pinned below their bleeding-edge majors because `eslint-plugin-react`/`typescript-eslint` hadn't caught up yet. See `plans/DECISIONS.md` and `plans/KNOWN_ISSUES.md` in the portal repo for the specifics and the revisit trigger.

---

# Future Improvements

_Not to be implemented as part of this step — recorded so they aren't lost, and so later steps don't silently reinvent them:_

- CI pipeline running `npm run lint`/`npm run build` on every push (currently manual only).
- A chosen component library / design system (currently hand-rolled CSS — an open decision, not an oversight).
- Real client-side routing once the app has more than a couple of pages (currently simple tab-state nav).
