# Tasks

Backlog of concrete, actionable tasks. For the single task actively being worked on, see [plans/CURRENT_TASK.md](../plans/CURRENT_TASK.md).

## Backlog

- [ ] Decide on auth approach (session vs. JWT) and implement it
- [ ] Build the base UI shell (nav, layout, theme) in `frontend/src` beyond the current tab-state nav
- [ ] Auto-detect/surface a stale `auth/.auth-state.json` in LIMSTESTING (today it just fails every test with "element not found" — see [docs/SETUP_GUIDE.md](SETUP_GUIDE.md)) rather than requiring the user to recognize that pattern themselves
- [ ] Set up CI (GitHub Actions or equivalent) running `npm run lint` and `npm run build`
- [ ] Add a test runner (unit tests for backend services, component tests for frontend) — deliberately not set up in the initial scaffold since no framework was specified
- [ ] Reconcile `docs/ROADMAP.md` (coarser-grained, predates the implementation-plan) with `docs/implementation-plan/001-project-roadmap.md` (authoritative, more detailed) — currently two roadmap documents describe overlapping phases at different granularity
- [ ] Verify the live round-trip Claude API call once a real `ANTHROPIC_API_KEY` is available — affects Step 5 directly, and Step 6/8/9's AI-generation paths indirectly (everything else in each is verified — see `plans/KNOWN_ISSUES.md`)
- [ ] Decide whether to keep, revert, or delete the Step 9 scratch demo files in LIMSTESTING (`pages/_HealingDemoScratch.page.js`, `tests/_HealingDemoScratch.spec.js`) — left in place with their healed locator applied so the real diff is reviewable; harmless (not referenced by `MODULE_SPEC_MAP` or any real suite) but not meant to be permanent
- [ ] Begin Step 10 (Enterprise Features — auth/RBAC, audit logging, executive dashboard, per `docs/implementation-plan/`) — not to be started without being explicitly asked

## Done

- [x] Repository scaffolded: frontend, backend, shared workspaces, full tooling, docs/plans/logs system
- [x] "Run Test" form (`RunTestPage`) with backend-driven config via `GET /api/test-config`
- [x] Real execution: `POST /api/test-runs` + SSE streaming, spawning Playwright against LIMSTESTING for Patient Registration, verified with a live run
- [x] Implementation-plan roadmap (`docs/implementation-plan/`) — 10-step phased plan grounding the architecture proposal in this codebase
- [x] Step 1 (Foundation) re-verified — no gaps found
- [x] Step 2 (Execution Engine) complete: extended to Employee Master and Field Boy Master (7 `@smoke` tests each, verified live), SQLite persistence for run history (survives restart, orphaned in-flight runs swept to `error`), `GET /api/test-runs` + `GET /api/test-runs/:id`, `RunHistoryPage`
- [x] Step 3 (Repository Analysis) complete: static parsers for LIMSTESTING page objects/specs/test-data, `RepositorySnapshot`, `POST /api/repository-analysis/snapshot` + retrieval endpoints, verified against real LIMSTESTING content
- [x] Step 4 (Knowledge Base) complete: ingests the Step 3 snapshot and LIMSTESTING's markdown docs into `knowledge_entries`, `POST /api/knowledge/ingest` + query/retrieval endpoints, verified live (409 entries, all real BUG-PREG-* defects individually retrievable)
- [x] Step 5 (AI Orchestrator) complete: Claude API integration (`@anthropic-ai/sdk`), `agentManager`/`contextBuilder`/`promptBuilder`/`memory`/`templates`, `ai_call_logs`, `POST /api/ai/health` + `GET /api/ai/logs` — verified everything except the live round-trip call (no API key available yet)
- [x] Step 6 (Bug Analysis Agent) complete: known-defect fast-path + stale-auth detection + full LLM fallback, `bug_analyses`, `POST /api/test-runs/:id/analyze` + `GET .../analysis`, verified live against real historical failures
- [x] Step 7 (Workflow Discovery) complete: `domExplorer.ts` live browser capture (new dependency: `playwright`), non-destructive Patient Registration walk, `workflow_discovery_runs`, `POST /api/workflow-discovery/run` + retrieval/comparison endpoints, verified live against the real UAT app (8-step capture, confirmed no record created, correct comparison)
- [x] Step 8 (Test Generation) complete: `planner/` implemented (was a placeholder), goal-grounded scenario generation + dedup + approval-gated export, `test_plans`/`proposed_scenarios`, verified live (dedup + approval/export gating; generation itself needs a real API key)
- [x] Step 9 (Self-Healing) complete: classifier + confidence-gated retry + human-approval-gated `apply` write-back to LIMSTESTING, `healing_reports`/`healing_config`, verified live end-to-end against a real, deliberately-broken scratch locator including a real file write-back and re-verified fix
