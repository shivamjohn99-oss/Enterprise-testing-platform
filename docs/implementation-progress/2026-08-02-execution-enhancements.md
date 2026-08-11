# Advanced Test Execution & Traceability — Implementation Progress

**Date**: 2026-08-02
**Written for**: someone new to this project, to understand what changed and why, without reading every file.

---

## Objective

The portal could already run a real Playwright suite and produce Allure/Excel reports, but it was a "black box" — you picked a module and a suite, clicked Run, and got a pass/fail count at the end. This change opens that black box up: you can now control exactly how a test run executes (headed or headless, how many workers, how many retries), see exactly how many test cases will run before you start, and after the run finishes, see exactly which test cases ran, which failed and why (with the full error, stack trace, screenshot, console output, and network log for each), and browse that same detail for any past run in history.

---

## UI Changes

**Run Test page**
- Three new controls: **Execution Mode** (Headed/Headless), **Workers** (1/2/4/6/8/Auto), **Retries** (0–3).
- A new **"Available Test Suites"** preview that appears once you pick a module — shows the real Functional/Smoke/Regression counts for that module (not made up), and next to the Test Type checkboxes, a live **"Selected Total: N Test Cases"** that updates as you check/uncheck boxes.
- After a run finishes, a new results section appears: the **Execution Summary** (Total/Executed/Passed/Failed/Skipped/Not Executed/Pass %/Fail %/Execution Time), a **Failed Test Details** list where each failure can be expanded to show everything about it, and a full **Executed Test Cases** table listing every test that ran.

**Run History page**
- The table now shows every column requested: Execution ID, Date, Time, User, Module, Suite, Browser, Mode (Headed/Headless), Workers, Retries, Total/Passed/Failed/Skipped, Duration, Status.
- Clicking a row now shows that run's full Execution Summary, Failed Test Details, and Executed Test Cases list — the exact same view as a fresh run, just for history. The raw log is still there too, just tucked behind a collapsible "Raw execution log" section instead of being the only thing shown.

**Dashboard**
- Six new cards above the module grid: Last Execution, Latest Pass Rate, Latest Fail Rate, Average Execution Time, Total Executions, Automation Coverage — these are cross-module numbers, distinct from each module's own card.

## Backend Changes

- **Execution config now actually reaches Playwright.** Headed mode adds `--headed`, a worker count adds `--workers=N` (Auto lets Playwright decide on its own), retries adds `--retries=N`. These were previously collected nowhere — the run always used Playwright's defaults regardless of what a user might have wanted.
- **A new endpoint, `GET /api/test-runs/:id/results`**, returns every individual test case from a run, enriched with which Module/Workflow it belongs to and whether it's tagged Smoke/Regression — pulled from the already-existing test catalogue, not stored a second time.
- **"Selected Total" math is accurate, not just addition.** Some test cases are tagged both Smoke and Regression — if you check both boxes, simply adding the two counts together would count those cases twice. The dashboard now also reports how many cases are tagged both, so the total shown is always correct.
- **Console Logs, Network Logs, and Stack Traces are now captured for every failed test.** These already existed inside Playwright's own structured output (LIMSTESTING's existing test setup already attaches them) — this change reads them out and stores them so a failure can be fully understood without opening a separate report. They're only kept for failed tests, not passing ones, to keep the database from growing without bound.
- **"User" is the real Windows/OS user who clicked Run**, not a fake login — this portal has no login system, so using the actual account running the backend is the honest way to answer "who ran this," rather than inventing an authentication system that wasn't asked for.

## Database Changes

Nothing existing was changed or removed — only new columns and one new table were added, and old runs continue to work correctly with the new columns simply blank:
- `test_runs` gained: how many tests were skipped, and who triggered the run.
- `test_run_results` (already existed for storing individual test outcomes) gained: the exact time each test started, its full stack trace, and — for failed tests only — its console output and network activity.

## APIs Updated

| Endpoint | What changed |
|---|---|
| `POST /api/test-runs` | Now accepts Execution Mode, Workers, and Retries alongside the existing fields |
| `GET /api/test-config` | Now also returns the valid Execution Mode / Workers / Retries choices |
| `GET /api/modules` | Each module now reports how many test cases are tagged both Smoke and Regression (needed for correct totals); the response also now includes the 6 new cross-module Dashboard numbers |
| `GET /api/test-runs/:id/results` | **New** — every individual test case from a run, with Module/Workflow/Smoke/Regression already filled in |

## Execution Flow

```
Run Test page (pick module, suites, execution mode/workers/retries, report types)
  → backend resolves the real spec files + builds the Playwright command with all the new flags
  → Playwright runs, and (for Laboratory tests specifically) attaches console/network logs to each test automatically
  → backend reads Playwright's own structured results: per-test status, duration, error, stack trace, and (for failures) console/network logs
  → results are saved, one row per test, linked to the run
  → Execution Summary + Failed Test Details + Executed Test Cases are all built from that same saved data — nothing is recomputed differently in two places
  → Dashboard and Run History both read the same saved data, so what you see live and what you see in history always match
```

## What Was Actually Verified (not just written)

- A real Laboratory Smoke run was triggered twice through the live API — once uncovered a genuine bug (Playwright's structured error data lives in a slightly different place than first assumed, so stack traces and console/network logs came back empty on the first attempt), which was found, fixed, and re-verified with a second live run before calling this done.
- Confirmed `--workers=2` was actually respected ("Running 18 tests using 2 workers" appeared in the real log).
- Confirmed stack traces now populate for every failed test, and console/network logs correctly populate for Laboratory test failures — and just as correctly stay empty for Patient Registration test failures, since that older test file was never set up to capture console/network output. That's not a bug — it's an honest reflection of what data actually exists for each test suite, not something invented to look complete.
- While debugging this, an unrelated stray test run was discovered in the run history (likely someone testing the app themselves in a browser) that failed all 18 tests — traced to an expired login session in the underlying test project, a well-known, previously-documented issue in that project, refreshed before running this feature's own verification so it wouldn't waste time re-discovering the same problem.

## Remaining Improvements

- **Allure HTML reports still require Java**, unchanged from the previous phase — this feature doesn't touch that limitation.
- **"Not Executed" can only be estimated from the module's overall catalogue counts**, not from a locked-in list decided at the moment a run started — if the catalogue changes between clicking Run and the run finishing, the "expected total" shown could shift slightly. This is a very unlikely edge case in practice, not a leaked worst-case in daily use.
- **Only Laboratory tests currently produce Console/Network Logs on failure** — Employee Master, Field Boy Master, and Patient Registration's specs would need to adopt the same `utils/labTest.js` fixture pattern in LIMSTESTING before their failures could show that same level of detail. Their stack traces and screenshots still work today regardless.
- **No automated tests exist for the portal's own backend/frontend code** — as with the previous phase, verification here relied on real build/lint checks and real live runs against the actual UAT server, not a dedicated regression suite for the portal itself.
