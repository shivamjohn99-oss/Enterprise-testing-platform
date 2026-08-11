# Known Issues

---

**Issue:** `npm audit` reports 6 high-severity advisories, all transitively via `brace-expansion`/`minimatch` pulled in by `eslint-plugin-react` and ESLint's own `@eslint/config-array`/`@eslint/eslintrc`.
**Impact:** Dev-tooling only (ESLint's dependency chain) — nothing in this chain ships to the built frontend or backend, so there is no production/runtime exposure.
**Why not fixed now:** `npm audit fix --force` would upgrade to `eslint@10`, which breaks `eslint-plugin-react` (see [DECISIONS.md](DECISIONS.md)) and would leave the project with a broken lint setup instead of a vulnerable-but-working one.
**Resolution path:** Re-run `npm audit fix` once `eslint-plugin-react`/`eslint-plugin-react-hooks`/`eslint-plugin-react-refresh` publish ESLint 10-compatible releases, then bump `eslint` to `^10` at the same time.

---

**Issue:** `typescript` is pinned to `^6.0.3` instead of the latest `^7.x`.
**Impact:** None currently — TS 6.0.3 is fully capable and matches what Vite's own scaffolding tool selected.
**Why not fixed now:** `typescript-eslint@8.65.0`'s peer range is `>=4.8.4 <6.1.0`; TypeScript 7 isn't supported yet.
**Resolution path:** Bump `typescript` once `typescript-eslint` publishes a release supporting TS 7.

---

**Issue:** No automated tests exist anywhere in the repo.
**Impact:** Regressions won't be caught automatically.
**Why not fixed now:** No testing framework was specified in the original scaffold requirements; adding one (Vitest/Jest, React Testing Library, Supertest, etc.) is a real decision that should be made deliberately, not defaulted silently.
**Resolution path:** Tracked as a backlog item in [docs/TASKS.md](../docs/TASKS.md).

---

**Issue:** `GET /api/test-runs/:id/stream`'s `EventSource` has no resume/dedupe handling for a genuine mid-run reconnect (as opposed to the normal post-`done` close, which is handled).
**Impact:** If the browser's `EventSource` auto-reconnects after a real network blip *while a run is still going*, the reconnect replays the full buffered log from the start, which would show as duplicated lines in the UI. Low likelihood on `localhost`.
**Why not fixed now:** Out of scope for v1 per [plans/DECISIONS.md](DECISIONS.md) — added complexity (event ids / `Last-Event-ID` handling) for an edge case that hasn't been observed.
**Resolution path:** If it becomes a real problem, use SSE's built-in `id:`/`Last-Event-ID` mechanism to resume from where the client left off instead of replaying the whole buffer.

---

**Issue (resolved 2026-07-31):** Test-run history used to be in-memory only (`playwrightRunner.service.ts`'s `runs` Map) — a backend restart lost every past run's record and log.
**Resolution:** Step 2's execution-engine work replaced the in-memory Map with SQLite persistence (`backend/src/database/`, via `node:sqlite`). Verified live: killed the backend both between runs and mid-run, restarted, confirmed history (including a correctly `error`-swept in-flight run) survived intact. Kept here, marked resolved, rather than deleted, so the history of what was fixed and when isn't lost — see [plans/DECISIONS.md](DECISIONS.md) for the three related decisions (datastore choice, orphan sweep, module extension).

---

**Issue (resolved 2026-07-31):** `node:sqlite` (used for run-history persistence, chosen in Step 2) requires Node ≥22.5, but root `package.json` still declared `"engines": { "node": ">=18.0.0" }` from the original scaffold.
**Resolution:** Bumped `engines.node` to `>=22.5.0` in the same change that introduced `node:sqlite`, so the declared minimum stays accurate rather than silently wrong.

---

**Issue (LIMSTESTING, not this repo):** LIMSTESTING's `auth/.auth-state.json` expires and, when stale, causes *every* test in a run to fail uniformly with "element not found" errors rather than a clear "not logged in" signal.
**Impact:** Discovered live while verifying this integration — an initial smoke run failed all 7 tests; regenerating the auth state (`node scripts/auth/generate-auth-state.js` in LIMSTESTING) and re-running produced the expected 6 passed / 1 real failure.
**Why not fixed now:** This is a LIMSTESTING-side operational characteristic, not something the portal's code controls. Documented in [docs/SETUP_GUIDE.md](../docs/SETUP_GUIDE.md) so it's recognizable next time rather than mistaken for a portal bug.
**Resolution path:** Could eventually be improved (in LIMSTESTING, not here) by making the login failure mode more distinguishable from a real app defect — out of scope for this repo.

---

**Issue:** The Step 5 AI Orchestrator's live round-trip Claude API call is unverified.
**Impact:** Everything up to the actual HTTP call to Anthropic has been verified — the no-key failure path (`503`, logged, backend stays healthy), the full `agentManager → contextBuilder → promptBuilder → aiService` pipeline, and every field/type used in `AnthropicProvider.ts` against the real installed SDK's `.d.ts` files (`npm run build` type-checks cleanly). What's unverified: does a real request actually succeed, is token usage/cost estimation accurate against real API responses, and does the server-side refusal fallback (`fallbacks: "default"`) actually engage on a real refusal.
**Why not fixed now:** No real `ANTHROPIC_API_KEY` was available during this build — the user explicitly chose to build and verify everything else now rather than wait for one.
**Resolution path:** Once a real key is available, set `ANTHROPIC_API_KEY` in `backend/.env` and call `POST /api/ai/health` — see [docs/SETUP_GUIDE.md](../docs/SETUP_GUIDE.md).

---

**Issue:** `backend/src/repository-analysis/specParser.ts` cannot capture tests generated inside a runtime `for` loop as individual entries.
**Impact:** In LIMSTESTING's `PatientRegistration.spec.js`, `PREG-BR-001` through `PREG-BR-014` (14 real tests, one per `testData.titleGenderMap` entry) are generated from a single `test(\`${id}: ...\`, ...)` line inside a `for` loop — the static parser sees that line once and cannot know it executes 14 times without evaluating the file. Confirmed via a live diff against `npx playwright test --list`: exactly this gap (14 tests) accounts for the entire remaining difference between the parsed count and the real count, everything else parses 1:1.
**Why not fixed now:** Actually resolving this would require evaluating/running the spec file (or a much heavier JS-semantics-aware parser) rather than static line scanning — out of scope for a lightweight analyzer, and the step doc itself accepts "parser brittleness" as a tradeoff.
**Resolution path:** None planned; documented as an accepted limitation. If it becomes a real problem, the loop-generated test's static line could special-case iterating `testData.<arrayName>` at ingestion time, at the cost of the parser needing to understand the specific loop shape rather than staying generic.

---

**Issue:** Step 8 (Test Planner)'s scenario *generation* is unverified — `POST /api/test-plans` requires a real LLM call with no deterministic fallback.
**Impact:** Everything else in Step 8 is verified live: context assembly, the real dedup match/no-match cases, and the full approve/reject/export gating (driven through the real API against a directly-seeded plan). Generation itself (does a real goal produce real, sensibly-grounded scenarios) is not.
**Why not fixed now:** No real `ANTHROPIC_API_KEY` was available. Unlike Steps 6/7/9, there's no meaningful degraded behavior to fall back to and verify instead — the endpoint correctly returns a real `503` in this state (verified).
**Resolution path:** Once a real key is available, call `POST /api/test-plans` with a real goal/module and review the generated scenarios' quality and grounding — see [docs/SETUP_GUIDE.md](../docs/SETUP_GUIDE.md).

---

**Issue:** Step 9 (Self-Healing)'s AI-sourced candidate *generation* is unverified — the same underlying gap as Step 8, applied to `locator-healing` candidates.
**Impact:** Every other stage of Step 9 is verified live and for real, including the highest-consequence action (`apply`'s write-back) — see `plans/COMPLETED_TASKS.md`. What's unverified specifically: does a real LLM call, given real DOM evidence, propose a genuinely good candidate locator with a defensible confidence score. The live demo's candidate was manually curated (and separately confirmed live to actually resolve) rather than AI-generated, exactly because no key was available.
**Why not fixed now:** Same reason as Step 5/6/8.
**Resolution path:** Once a real key is available, trigger `POST /api/test-runs/:id/heal/:testCaseId` against a real locator failure and review the AI-proposed candidates' quality/confidence calibration.

---

**Issue:** Step 9's scratch demo files remain in the LIMSTESTING checkout.
**Impact:** `pages/_HealingDemoScratch.page.js` and `tests/_HealingDemoScratch.spec.js` were added to LIMSTESTING to exercise the healing pipeline live (per that step's own testing checklist — "a controlled test case with a deliberately wrong locator, in a scratch copy, not committed to LIMSTESTING"). The applied fix now leaves the scratch page object's locator in a *working* state, git-diffable and easy to review. Harmless — referenced by no real spec, no `MODULE_SPEC_MAP` entry — but not meant to be permanent.
**Why not fixed now:** Left in place deliberately so the real `apply` diff stays inspectable, per the user's own explicit request to see and be able to revert it themselves.
**Resolution path:** The user should review `git diff`/`git status` in the LIMSTESTING checkout and delete both files (or `git checkout --` / remove) once satisfied, or ask for them to be cleaned up.

---

**Issue:** A workflow-discovery capture's `interactiveElements` count on the very first (post-navigation) step can vary between otherwise-identical runs (observed: 200 vs. 16 on two consecutive runs against an unchanged app).
**Impact:** Labels, URLs, and titles are stable and identical across runs (verified); only the raw element-count metric on the initial capture fluctuates, apparently due to page-hydration timing in this React app rather than a code bug. `discoveryRunner.ts`'s comparison logic doesn't use `interactiveElements` at all, so this doesn't affect the comparison feature's reliability — the concern Step 7's own determinism acceptance criterion is protecting against.
**Why not fixed now:** Root-causing exactly which hydration signal to wait for (rather than the current fixed `networkidle` + 1s) would need deeper investigation of this specific React app's load sequence; the practical impact on what the system actually uses this data for is minimal.
**Resolution path:** If `interactiveElements` counts become load-bearing for some future feature, replace the fixed wait with waiting for a specific known element (e.g. the Title field) to be attached before capturing, the same pattern already used in LIMSTESTING's own `PREG-D-001` test for exactly this kind of race.
