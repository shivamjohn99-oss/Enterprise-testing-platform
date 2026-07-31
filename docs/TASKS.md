# Tasks

Backlog of concrete, actionable tasks. For the single task actively being worked on, see [plans/CURRENT_TASK.md](../plans/CURRENT_TASK.md).

## Backlog

- [ ] Decide on auth approach (session vs. JWT) and implement it
- [ ] Choose and wire up a database/ORM for `backend/src/database`
- [ ] Build the base UI shell (nav, layout, theme) in `frontend/src` beyond the current tab-state nav
- [ ] Persist test-run history once storage exists (currently in-memory only — a backend restart loses all past run records)
- [ ] Extend `MODULE_SPEC_MAP`/`BROWSER_PROJECT_MAP` in `playwrightRunner.service.ts` to cover more LIMSTESTING modules (Employee Master, Field Boy Master) beyond Patient Registration
- [ ] Add `@smoke`/`@regression` tags to more LIMSTESTING spec files the same way it was done for `PatientRegistration.spec.js`, so Test Type filtering works for every module, not just Patient Registration
- [ ] Auto-detect/surface a stale `auth/.auth-state.json` in LIMSTESTING (today it just fails every test with "element not found" — see [docs/SETUP_GUIDE.md](SETUP_GUIDE.md)) rather than requiring the user to recognize that pattern themselves
- [ ] Set up CI (GitHub Actions or equivalent) running `npm run lint` and `npm run build`
- [ ] Add a test runner (unit tests for backend services, component tests for frontend) — deliberately not set up in the initial scaffold since no framework was specified

## Done

- [x] Repository scaffolded: frontend, backend, shared workspaces, full tooling, docs/plans/logs system
- [x] "Run Test" form (`RunTestPage`) with backend-driven config via `GET /api/test-config`
- [x] Real execution: `POST /api/test-runs` + SSE streaming, spawning Playwright against LIMSTESTING for Patient Registration, verified with a live run
