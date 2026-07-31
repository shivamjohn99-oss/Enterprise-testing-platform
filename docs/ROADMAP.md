# Roadmap

## Phase 0 — Scaffold (current)

- [x] Monorepo structure (frontend / backend / shared)
- [x] TypeScript, ESLint, Prettier configured across the monorepo
- [x] Working frontend ↔ backend vertical slice (`/api/health`)
- [x] Documentation and planning system in place

## Phase 1 — Portal foundations

- [ ] Authentication / user model
- [ ] Persistent storage (`backend/src/database`)
- [ ] Base UI shell: navigation, layout, theming
- [ ] CI pipeline (lint, build, test on push)

## Phase 2 — Playwright framework integration

- [ ] Define the integration contract with the external Playwright framework repository
- [ ] Implement `backend/src/agents` to dispatch/track runs against that framework
- [ ] Surface run status and results in the portal UI

## Phase 3 — Autonomous planning

- [ ] `backend/src/planner`: turn a high-level testing goal into concrete test tasks
- [ ] `backend/src/knowledge`: knowledge base to inform planning decisions
- [ ] `backend/src/report`: turn raw results into trends, summaries, flakiness signals

This roadmap is directional, not a commitment to dates. Update it as priorities shift — see [plans/MASTER_PLAN.md](../plans/MASTER_PLAN.md) for the current day-to-day plan.
