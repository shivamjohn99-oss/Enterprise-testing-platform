# Changelog

All notable changes to this project are recorded here, newest first.

## [Unreleased]

### Added

- Initial project scaffold: npm-workspaces monorepo (`frontend`, `backend`, `shared`)
- Frontend: React + Vite + TypeScript, with a `/api/health` vertical slice (`components/`, `pages/`, `hooks/`, `services/`, `types/`, `styles/`, `utils/`, `assets/`)
- Backend: Express + TypeScript, `/api/health` endpoint, placeholder structure for future agent/planner/worker/report/knowledge orchestration layers
- Shared TypeScript package (`@enterprise-testing-portal/shared`) for cross-cutting types
- ESLint (flat config) + Prettier configured across the whole monorepo
- Full documentation set (`docs/`), architecture/knowledge/prompts/api/scripts/assets scaffolding, and the self-updating `plans/` + `logs/` tracking system
- "Run Test" page (`frontend/src/pages/RunTestPage.tsx`): a Product → Module → Test Type → Browser → Environment form, all options served live by a new `GET /api/test-config` backend endpoint (`backend/src/services/testConfig.service.ts`). Added simple tab navigation (`Home` / `Run Test`) in `App.tsx`
- Real execution: `POST /api/test-runs` + `GET /api/test-runs/:id/stream` (`backend/src/agents/playwrightRunner.service.ts`) spawn the Playwright CLI against a local LIMSTESTING checkout (`LIMS_TESTING_PROJECT_PATH`) and stream live output back over Server-Sent Events. `RunTestPage` now actually runs Patient Registration tests instead of just displaying the payload. Tagged the 7 `PREG-P` (Positive/UI Inventory) tests in LIMSTESTING's `tests/PatientRegistration.spec.js` with `@smoke` so the "Smoke" test type filters to a fast subset instead of the full 99-test/~15-minute file. Verified with a real run against the live UAT app.
