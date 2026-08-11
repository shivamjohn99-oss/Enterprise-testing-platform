# Step 2 — Execution Engine

> **Status: complete (2026-07-31).** All three LIMSTESTING modules are wired up with verified live smoke runs, and run history now persists to SQLite across backend restarts. See `plans/COMPLETED_TASKS.md` for the full verification record.

---

# Goal

Give the portal a real, deterministic way to execute the existing Playwright framework and observe results live — the "Execution Service → Playwright Executor → Existing Playwright Framework" layer from the architecture proposal (§5) — with zero AI involved. Everything AI-related in later steps reasons *about* what this layer produces; it never replaces it.

---

# Objectives

- Trigger a real Playwright run from the portal UI for a given product/module/test-type/browser/environment.
- Stream that run's output live, not just a final result.
- Do so safely: no command injection, no overlapping runs corrupting shared state.
- Extend coverage from one LIMSTESTING module (Patient Registration — done) to the others already supported there (Employee Master, Field Boy Master — per the proposal's §3).
- Persist run history so it survives a backend restart (currently in-memory only).

---

# Features

**Already implemented:**
- Whitelist-mapped module → spec file, browser → Playwright project (no string concatenation into the spawned command).
- Single-run-at-a-time lock (prevents concurrent Playwright processes fighting over LIMSTESTING's shared `auth/.auth-state.json`, `playwright-report/`, `allure-results/`).
- Real child-process spawn (`npx playwright test ...`) with `cwd` set to the LIMSTESTING checkout.
- Live output via Server-Sent Events: buffered replay + live subscribe, final status + exit code.
- Test-type filtering via `@smoke` tag (added to a representative subset of `PatientRegistration.spec.js`) vs. the full file for "Regression."

**New in this step:**
- Extend `MODULE_SPEC_MAP` to Employee Master and Field Boy Master.
- Add `@smoke` tags to a representative subset of each of those modules' spec files, the same way it was done for Patient Registration.
- Persist `TestRun` records (and their full logs) to durable storage instead of an in-memory `Map`.
- A `GET /api/test-runs` (list) and `GET /api/test-runs/:id` (single, non-streaming) endpoint, so run history is browsable after the fact, not just live-streamable.

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/agents/playwrightRunner.service.ts` | Extend `MODULE_SPEC_MAP`/`BROWSER_PROJECT_MAP`; replace the in-memory `runs` Map with a persistence-backed store (see Database changes) |
| `backend/src/controllers/testRuns.controller.ts` | Add `listTestRuns`, `getTestRun` handlers |
| `backend/src/routes/testRuns.routes.ts` | Add `GET /` and `GET /:id` routes |
| `backend/src/database/` | First real use of this folder — connection + a `test_runs` table/collection, per whatever DB is chosen (see Database changes) |
| `LIMSTESTING/tests/EmployeeMaster.spec.js`, `LIMSTESTING/tests/FieldBoyMaster.spec.js` | Add `@smoke` tags to a representative subset, same convention as `PatientRegistration.spec.js` |

---

# APIs

| Method | Path | Status |
| --- | --- | --- |
| POST | `/api/test-runs` | Implemented |
| GET | `/api/test-runs/:id/stream` | Implemented |
| GET | `/api/test-runs` | **New this step** — paginated list of past + current runs |
| GET | `/api/test-runs/:id` | **New this step** — single run's current state (for a client that missed the live stream) |

---

# Database changes

Not yet chosen (tracked as an open decision in the portal's `docs/TASKS.md`). This step requires *a* choice to be made — recommend the smallest viable option (e.g., SQLite via a lightweight ORM, given single-instance/local deployment today) rather than provisioning a full server-based DB prematurely; Step 10 (Enterprise Features) is the right place to revisit this if/when multi-instance deployment becomes real. Schema, minimally:

- `test_runs`: `id`, `request` (JSON), `status`, `started_at`, `finished_at`, `exit_code`.
- `test_run_logs`: `run_id`, `line_number`, `content` — or a single `log` blob column on `test_runs` if line-level querying isn't needed yet.

---

# UI changes

- A run-history view (new page or a section of `RunTestPage`) listing past runs with status, module, and timestamps, each linking to its full log.
- No change to the live-streaming run experience itself.

---

# Backend changes

- `playwrightRunner.service.ts` writes through to the database on every status transition (not just at completion), so `GET /api/test-runs/:id` reflects an in-progress run accurately even without the SSE connection.
- Existing whitelist/lock/spawn logic is unchanged — this step only changes what happens to a run's *record*, not how the run itself is triggered.

---

# Sequence Diagram

```
Frontend            Backend (controller)      playwrightRunner.service     Database         LIMSTESTING (child process)
   │  POST /test-runs      │                          │                       │                    │
   ├───────────────────────▶  startRun()               │                       │                    │
   │                        ├─────────────────────────▶│  whitelist lookup     │                    │
   │                        │                          ├──────────────────────▶ insert (running)    │
   │                        │                          ├───────────────────────────────────────────▶ spawn npx playwright
   │  202 {id}              │◀─────────────────────────┤                       │                    │
   │◀───────────────────────┤                          │                       │                    │
   │  GET /test-runs/:id/stream                        │  stdout/stderr line   │                    │
   │───────────────────────────────────────────────────┤◀──────────────────────────────────────────┤
   │  SSE: event: line                                  │  update log (append)  │                    │
   │◀────────────────────────────────────────────────────┼──────────────────────▶│                    │
   │                        │                          │  process exit          │                    │
   │  SSE: event: done                                  ├──────────────────────▶ update (passed/failed)
   │◀────────────────────────────────────────────────────┤                       │                    │
```

---

# Data Flow

1. User submits the Run Test form → `POST /api/test-runs`.
2. `startRun()` validates the whitelist, checks the single-run lock, inserts a `running` record into the database, spawns the CLI process.
3. As the process emits stdout/stderr, each line is appended to the record's log (in the database, not just an in-memory array) and broadcast to any subscribed SSE clients.
4. On process exit, the record is updated with final status + exit code; a final SSE `done` event is sent.
5. A client that reconnects later, or never opened the stream at all, can still retrieve the full result via `GET /api/test-runs/:id`.

---

# Dependencies

- Step 1 (Foundation) — the backend/frontend scaffold this runs inside.
- A database choice — the one open prerequisite this step introduces and must resolve before the persistence half can be built (the execution/streaming half has no such dependency and is already done).

---

# Acceptance Criteria

- [x] `POST /api/test-runs` + SSE streaming works for Patient Registration (done, verified against live UAT).
- [x] The same works for Employee Master and Field Boy Master.
- [x] `@smoke` tags exist on a representative subset of all three modules' spec files.
- [x] Run history survives a backend restart.
- [x] `GET /api/test-runs` and `GET /api/test-runs/:id` return accurate data for both in-progress and completed runs.

---

# Testing Checklist

- [x] Live run against Patient Registration, smoke-filtered, watched end-to-end via SSE, cross-checked against a direct `curl` of the stream.
- [x] Single-run lock verified (second `POST` while one is active returns `409`).
- [x] Live run against Employee Master and Field Boy Master, each smoke-filtered — all 7/7 passed each.
- [x] Kill the backend mid-run and after a completed run; confirm `GET /api/test-runs/:id` still returns the correct final state after restart — verified both cases: a completed run's full record/log survived a clean restart, and a run killed mid-flight was correctly swept to `error` on the next startup with its partial log intact.
- [x] Confirm `GET /api/test-runs` pagination behaves correctly — verified `total` count and newest-first ordering with 4 accumulated runs; full page-boundary testing (>20 runs) deferred until real usage produces that much history.

---

# Risks

- **Windows process-spawning quirks.** Already hit and fixed once (`spawn EINVAL` without `shell: true`) — see `plans/LEARNINGS.md` in the portal repo. Extending to more modules doesn't introduce new spawn behavior, but should be re-verified per module rather than assumed.
- **LIMSTESTING session/auth staleness.** A 100%-fail run is often a stale `auth/.auth-state.json`, not a real regression (already observed once). This isn't fixable from the portal side; Step 6 (Bug Analysis) is where this starts becoming automatically distinguishable from a real failure rather than something a human has to recognize.
- **Persistence migration risk.** Moving from an in-memory Map to a real datastore mid-flight (i.e., while a run is active) needs a clear story for what happens to in-flight runs during a backend deploy — out of scope to solve generally in this step, but should be a conscious decision (e.g., "in-flight runs are lost on deploy, that's acceptable for v1") rather than an accident.

---

# Future Improvements

- A real job queue (`backend/src/worker/`) instead of a single in-memory lock, to support more than one concurrent run once there's a reason to (e.g., multiple LIMSTESTING checkouts, or non-conflicting modules that could safely run in parallel).
- Resume/dedupe for a genuinely disconnected SSE client mid-run (currently replays the whole buffer on reconnect — acceptable today, tracked in the portal's `plans/KNOWN_ISSUES.md`).
- Cancel-a-running-test support (currently a run can only be waited out, not stopped).
