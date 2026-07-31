# Folder Structure

```
enterprise-testing-portal/
├── frontend/                  React + Vite + TypeScript app
│   ├── src/
│   │   ├── components/        Reusable presentational components (e.g. HealthBadge)
│   │   ├── pages/              Top-level route/page components (e.g. HomePage)
│   │   ├── hooks/               Custom React hooks (e.g. useHealthStatus)
│   │   ├── services/            API client functions (talk to the backend)
│   │   ├── types/                Frontend-only TypeScript types
│   │   ├── styles/               Global stylesheet(s)
│   │   ├── utils/                 Pure helper functions
│   │   └── assets/                 Images/fonts bundled into the app
│   └── vite.config.ts           Vite config, incl. dev-server proxy to the backend
│
├── backend/                   Express + TypeScript API
│   └── src/
│       ├── controllers/        Request handlers (thin — parse req, call services, send res)
│       ├── routes/              Express Router wiring
│       ├── middleware/          Cross-cutting request handling (logging, error handling)
│       ├── services/             Business logic
│       ├── config/               Environment/config loading
│       ├── database/             DB connection + models (not implemented yet)
│       ├── utils/                 Pure helper functions
│       ├── types/                 Backend-only TypeScript types
│       ├── agents/                Future: orchestration of the external Playwright framework
│       ├── planner/                Future: turns testing goals into concrete test tasks
│       ├── worker/                  Future: executes planned tasks
│       ├── report/                   Future: turns results into reports
│       └── knowledge/                 Future: runtime knowledge base for planning
│
├── shared/                    @enterprise-testing-portal/shared — types shared by frontend & backend
│
├── docs/                      Prose documentation (this file's home)
├── plans/                     Live planning/task-tracking files (see plans/MASTER_PLAN.md)
├── logs/                       activity-log.md — timestamped record of every significant action
├── architecture/                Diagrams / ADRs (empty until needed)
├── knowledge/                    Repo-level knowledge base / research notes (empty until needed)
├── prompts/                       Prompt templates for the future planner/agents (empty until needed)
├── api/                             API contract (openapi.yaml), separate from the implementation
├── scripts/                          Standalone dev/ops scripts (empty until needed)
├── assets/                             Project-level design assets (empty until needed)
│
├── package.json                npm workspaces root (frontend, backend, shared)
├── tsconfig.base.json           Shared TypeScript compiler options, extended by each workspace
├── eslint.config.js               Root ESLint flat config, covers frontend + backend
├── .prettierrc.json                 Prettier config
└── .gitignore
```

## Conventions this structure encodes

- **Frontend source lives under `frontend/src/`**, following standard Vite convention — not directly under `frontend/`.
- **`docs/` holds prose documentation; `api/` holds the API contract; `architecture/` holds diagrams.** These are deliberately separate so each can grow independently without becoming one giant folder.
- **Root-level `assets/` vs `frontend/src/assets/`**: the root one is for project/design assets (logos, doc screenshots); the frontend one is for assets the running app actually bundles.
- **`backend/src/agents`, `planner`, `worker`, `report`, `knowledge`** exist now, ahead of their implementation, because they define the shape this backend is being built toward: turning a testing goal into a plan, dispatching it to the external Playwright framework, and reporting on results.
