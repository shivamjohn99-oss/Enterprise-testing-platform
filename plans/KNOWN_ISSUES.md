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

**Issue:** All test-run history is in-memory only (`playwrightRunner.service.ts`'s `runs` Map) — a backend restart loses every past run's record and log.
**Impact:** Can't look back at a previous run's result after restarting the dev server.
**Why not fixed now:** No persistent storage exists yet in the backend (`backend/src/database` is still an empty placeholder) — this is the same underlying gap as the `/api/test-config` hardcoding, not a new one.
**Resolution path:** Tracked in [docs/TASKS.md](../docs/TASKS.md) alongside the broader "choose and wire up a database" task.

---

**Issue (LIMSTESTING, not this repo):** LIMSTESTING's `auth/.auth-state.json` expires and, when stale, causes *every* test in a run to fail uniformly with "element not found" errors rather than a clear "not logged in" signal.
**Impact:** Discovered live while verifying this integration — an initial smoke run failed all 7 tests; regenerating the auth state (`node scripts/auth/generate-auth-state.js` in LIMSTESTING) and re-running produced the expected 6 passed / 1 real failure.
**Why not fixed now:** This is a LIMSTESTING-side operational characteristic, not something the portal's code controls. Documented in [docs/SETUP_GUIDE.md](../docs/SETUP_GUIDE.md) so it's recognizable next time rather than mistaken for a portal bug.
**Resolution path:** Could eventually be improved (in LIMSTESTING, not here) by making the login failure mode more distinguishable from a real app defect — out of scope for this repo.
