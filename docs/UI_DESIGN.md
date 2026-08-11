# UI Design

## Current state

The UI has three pages, switched via lightweight tab state in `App.tsx` (no routing library yet — see [plans/DECISIONS.md](../plans/DECISIONS.md)):

- `frontend/src/pages/HomePage.tsx` — proves the frontend/backend connection via `/api/health`.
- `frontend/src/pages/RunTestPage.tsx` — the "Run Test" form (Product → Module → Test Type → Browser → Environment → Run Test), driven entirely by backend config (`GET /api/test-config`). Submitting starts a real Playwright run against LIMSTESTING (`POST /api/test-runs`) and streams live output into a scrolling log panel with a running/passed/failed status badge (`useTestRunStream`, backed by Server-Sent Events). The form disables while a run is active.
- `frontend/src/pages/RunHistoryPage.tsx` — a paginated table of past runs (`GET /api/test-runs`, `useTestRunHistory`), with module ids resolved to display names via the same `useTestConfig` data `RunTestPage` uses (no duplicated lookup). Clicking a row fetches and displays that run's full persisted log (`GET /api/test-runs/:id`, `useTestRunDetail`) — reusing the `.test-run-log`/`.run-status` styles already established by `RunTestPage` rather than inventing new ones.

No design system or component library has been chosen yet — deliberately, since none was specified and it's a bigger decision than this scaffold should make unilaterally.

## Conventions in place

- **Styling**: plain CSS in `frontend/src/styles/index.css`, using CSS custom properties for theming and `prefers-color-scheme` for light/dark support. No CSS-in-JS or utility framework is installed yet.
- **Components** (`components/`) should be small and presentational; take data via props, don't fetch data themselves. See `HealthBadge.tsx`.
- **Pages** (`pages/`) compose components and hooks into a full screen. See `HomePage.tsx`, `RunTestPage.tsx`.
- **Data fetching** happens in `hooks/`, backed by `services/`, never directly in a component — see `useHealthStatus.ts` + `services/health.ts`, and `useTestConfig.ts` + `services/testConfig.ts`.
- **Form option lists are backend-driven, never hardcoded in the frontend** — `RunTestPage` renders whatever `GET /api/test-config` returns, so adding a new product/module/browser/environment is a backend change only. See [plans/DECISIONS.md](../plans/DECISIONS.md).
- **Live/streaming data uses the browser's native `EventSource`, not a polling loop or a new dependency** — see `useTestRunStream.ts`. A hook that opens a stream needs to reset its own state when its subscription key changes (here, `runId`); doing that reset via a plain `setState` call at the top of the effect trips `react-hooks`' "no setState directly in an effect" rule, so it's done as a render-phase adjustment (compare the incoming id to a tracked previous id, reset if they differ) — the pattern React's own docs recommend for "reset state when a prop changes".

## Open decisions for the next phase

- Component library / design system (or none — hand-rolled CSS)
- Routing (React Router vs. another option) once there are more than two pages — current tab-state approach won't scale past a handful of screens
- State management approach, if/when state grows beyond local component/hook state

These should be recorded in [plans/DECISIONS.md](../plans/DECISIONS.md) once made.
