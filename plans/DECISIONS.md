# Decisions

---

### npm workspaces monorepo

**Problem:** `frontend`, `backend`, and `shared` need to be developed together, with `shared` importable by both, and installed/tooled as one project.
**Decision:** Root `package.json` declares `"workspaces": ["frontend", "backend", "shared"]`.
**Reason:** Single `npm install`, native `workspace:*`-style resolution for `shared`, one place to configure ESLint/Prettier/TypeScript base config.
**Advantages:** Simple, zero extra tooling (no Turborepo/Nx needed for a project this size), matches the "npm as package manager" requirement.
**Tradeoffs:** Less powerful than a dedicated monorepo tool (no task caching/graph-aware builds) — acceptable at current scale; can be revisited if the repo grows significantly.

---

### Frontend source under `frontend/src/`, not `frontend/`

**Problem:** The requested folder list (`components/`, `pages/`, etc.) didn't specify whether they nest under `src/`.
**Decision:** Nest them under `frontend/src/`.
**Reason:** This is Vite's own convention (`npm create vite@latest -- --template react-ts` generates `src/`), and fighting that convention would add friction for no benefit.
**Advantages:** Zero custom Vite config needed for module resolution; matches what any React/Vite developer expects.
**Tradeoffs:** None significant.

---

### `docs/` holds everything except `README.md`

**Problem:** The requested doc file list didn't specify a location.
**Decision:** `README.md` stays at repo root; the other 10 doc files live in `docs/`.
**Reason:** GitHub, npm, and most IDEs expect `README.md` at the root; bundling everything into `docs/` would bury it.
**Advantages:** Standard, discoverable.
**Tradeoffs:** None.

---

### Root `api/` folder holds the OpenAPI contract, not implementation

**Problem:** A root-level `api/` folder was requested alongside `backend/`, which already has `routes/`/`controllers/`.
**Decision:** `api/` holds `openapi.yaml` (the API contract), kept separate from `backend/src/routes` (the implementation) and `docs/API_DESIGN.md` (prose conventions).
**Reason:** Contract-first documentation benefits from living outside the implementation, versioned and reviewable on its own.
**Advantages:** Clear separation of "what the API promises" vs. "how it's implemented."
**Tradeoffs:** Requires discipline to keep the two in sync; not automated in this initial scaffold.

---

### ESLint (flat config) + Prettier as separate concerns

**Problem:** Need consistent linting and formatting across two different runtime environments (browser/React, Node/Express) in one config.
**Decision:** One root `eslint.config.js` using `typescript-eslint`, with file-glob overrides for `frontend/**` (React rules + browser globals) and `backend/**` (Node globals). Prettier runs as an independent formatter, not as an ESLint rule (`eslint-config-prettier` disables ESLint's own stylistic rules).
**Reason:** Mixing formatting into lint rules (via `eslint-plugin-prettier`) makes every format issue a lint error, which is slower and less clear than treating linting (correctness) and formatting (style) as separate steps.
**Advantages:** Fast `npm run format` for style, `npm run lint` focused purely on correctness.
**Tradeoffs:** Two commands to run instead of one; mitigated by both being one-liners.

---

### ESLint pinned to `^9.39.5`, not the newly-released ESLint 10

**Problem:** `npm install` failed — `eslint-plugin-react@7.37.5`'s peer dependency range is `^3–9.7`, so it doesn't yet support ESLint 10 (which had just become the default `npm view eslint version` result).
**Decision:** Pin `eslint` (and `@eslint/js`) to the latest `9.x` release instead of jumping to 10.
**Reason:** Forcing the install with `--legacy-peer-deps`/`--force` would produce a genuinely broken lint setup for the frontend (React rules use `eslint-plugin-react`).
**Advantages:** Correct, working lint setup today.
**Tradeoffs:** Will need to bump to ESLint 10 once `eslint-plugin-react` (and the hooks/refresh plugins) publish compatible releases — tracked in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

---

### TypeScript pinned to `^6.0.3`, not TypeScript 7

**Problem:** `npm install` failed — `typescript-eslint@8.65.0`'s peer range is `>=4.8.4 <6.1.0`, so it doesn't yet support the newly-released TypeScript 7.
**Decision:** Pin `typescript` to `^6.0.3` (the latest release under `6.1.0`) across the whole monorepo, matching what Vite's own `create-vite` template had already selected.
**Reason:** Same as above — `typescript-eslint` is a hard dependency for linting; using an unsupported TS version would silently produce an unreliable lint setup.
**Advantages:** Consistent, working TypeScript version across `frontend`/`backend`/`shared`.
**Tradeoffs:** Will need to bump once `typescript-eslint` supports TS 7 — tracked in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

---

### One working vertical slice (`/api/health`) instead of an inert scaffold

**Problem:** A folder structure with empty files doesn't prove the pieces actually work together.
**Decision:** Implement a real `GET /api/health` endpoint, called by the frontend through `services/`/`hooks/`, with the Vite dev server proxying `/api` to the backend.
**Reason:** Catches integration issues (CORS, module resolution, workspace linking) immediately rather than when the first real feature is built.
**Advantages:** The scaffold is demonstrably correct, not just structurally plausible.
**Tradeoffs:** A small amount of "extra" code in a pure-scaffold task — judged worth it for the verification value.

---

### "Run Test" form options are backend-driven, not hardcoded

**Problem:** The "Run Test" form needs Product/Module/Test Type/Browser/Environment option lists. These could live as frontend constants or be served by the backend.
**Decision:** Added `GET /api/test-config`, backed by `backend/src/services/testConfig.service.ts`, returning all option lists (including modules nested per product). The frontend (`useTestConfig` + `RunTestPage`) renders whatever that endpoint returns and hardcodes nothing.
**Reason:** User explicitly chose "backend-driven from the start" over hardcoding in the frontend.
**Advantages:** Adding/changing a product, module, browser, or environment is a backend-only change; no frontend redeploy needed. Also matches the shape a real product/module catalog will eventually take (e.g., backed by a database).
**Tradeoffs:** Slightly more code upfront (service + controller + route + shared types) than a frontend constant would have needed; judged worth it since the option was explicitly requested and the wiring is trivial to extend later.

---

### Simple tab-state navigation instead of a routing library

**Problem:** With a second page (`RunTestPage`) added alongside `HomePage`, the app needs some way to switch between them.
**Decision:** `App.tsx` holds a `useState<"home" | "run-test">` and renders the active page directly — no React Router or other routing library installed.
**Reason:** Routing is flagged as an open decision in [docs/UI_DESIGN.md](../docs/UI_DESIGN.md) that shouldn't be made unilaterally (URL structure, nested routes, and a router choice are bigger decisions than "add a second page" warrants). Two tabs don't need URLs to be useful yet.
**Advantages:** Zero new dependencies; trivial to understand.
**Tradeoffs:** Doesn't give pages their own URLs (no deep-linking, no browser back/forward support). This will need to be replaced with real routing once the page count or the need for shareable/bookmarkable URLs grows — tracked as an open decision in [docs/UI_DESIGN.md](../docs/UI_DESIGN.md).

---

### `git init` without committing

**Problem:** The spec requires a `.gitignore`, implying version control, but the working directory was not a git repository.
**Decision:** Run `git init`; do not create any commits.
**Reason:** Standing instructions are to never commit without explicit request. Initializing the repo is low-risk and reversible; committing is a separate decision for the user to make.
**Advantages:** `.gitignore` has something to apply to; user retains full control over the first commit.
**Tradeoffs:** None.

---

### Execute LIMSTESTING via `child_process.spawn`, not a new API inside that repo

**Problem:** The portal needs to actually trigger real Playwright runs in a separate, existing project (`D:\ITDose\LIMSTESTING`) on the same machine.
**Decision:** `backend/src/agents/playwrightRunner.service.ts` spawns the Playwright CLI (`npx playwright test ...`) as a child process with `cwd` set to the LIMSTESTING checkout, rather than building any new server/API inside that repo.
**Reason:** Both projects are local to the same machine; LIMSTESTING has no existing HTTP surface, and building one there would mean maintaining code in a repo this project doesn't own, for no benefit over just invoking its existing, working CLI.
**Advantages:** Zero changes needed to LIMSTESTING beyond the `@smoke` tags (see below); reuses its existing config (`playwright.config.js`), auth session, and reporters untouched.
**Tradeoffs:** Tightly coupled to running on the same machine as the LIMSTESTING checkout (no remote execution) — acceptable, since that's the actual current setup and was the explicit ask ("on my local machine").

---

### Module/browser → command mapping is a whitelist lookup, never string concatenation

**Problem:** `moduleId` and `browser` in a `POST /api/test-runs` request body originate from a web form and end up influencing a spawned shell command (spec file path, `--project`).
**Decision:** `playwrightRunner.service.ts` looks these up in fixed `Record<string, string>` maps (`MODULE_SPEC_MAP`, `BROWSER_PROJECT_MAP`); an unrecognized value is rejected with `400` before anything is spawned. The resolved values are passed as separate elements of the `spawn()` args array, never interpolated into a shell string.
**Reason:** Even though today's only caller is our own frontend, an HTTP endpoint that shells out is exactly the kind of surface that becomes a command-injection vector the moment anything else can reach it. A whitelist costs nothing and closes that off permanently.
**Advantages:** No path/command injection surface; also gives a clear, useful 400 error for typos instead of an opaque spawn failure.
**Tradeoffs:** Every new module/browser needs an explicit map entry — an intentional friction, not an oversight (see `backend/src/agents/README.md`).

---

### One test run at a time

**Problem:** A second `POST /api/test-runs` while one is already running would spawn a second Playwright process against the same LIMSTESTING checkout.
**Decision:** `playwrightRunner.service.ts` tracks a single `activeRunId`; a second start attempt while it's set is rejected with `409`.
**Reason:** Concurrent Playwright processes in the same checkout would race over shared state: `auth/.auth-state.json`, `playwright-report/`, `allure-results/`, `test-results/`. This isn't a portal design preference — it's a real constraint of how LIMSTESTING is laid out today.
**Advantages:** Simple to implement and reason about; the failure mode (a rejected second start) is obvious to the user instead of silently-corrupted shared output.
**Tradeoffs:** No queueing — a rejected run has to be retried manually once the first finishes. Acceptable for a single-operator local tool; would need real queuing before this could serve multiple concurrent users.

---

### Progress via Server-Sent Events, not polling

**Problem:** A run can take up to ~15 minutes (the full 99-test Patient Registration suite); the user explicitly wants to watch it happen, not just see a final result.
**Decision:** `GET /api/test-runs/:id/stream` is an SSE endpoint (buffered replay + live subscribe via a per-run Node `EventEmitter`); the frontend consumes it with the browser's native `EventSource` — no new dependency on either side.
**Reason:** User's explicit choice over polling, given the run duration.
**Advantages:** Real-time terminal-like feedback; simpler than it sounds because both Express and browsers support SSE natively.
**Tradeoffs:** No resume-from-disconnect/dedupe if a client's `EventSource` auto-reconnects mid-run (out of scope for v1 — see [plans/KNOWN_ISSUES.md](KNOWN_ISSUES.md)). At the time this decision was made, a hard backend restart also lost all run history — that gap was closed by the SQLite persistence decision below.

---

### Tag a representative subset of `PatientRegistration.spec.js` with `@smoke`, in LIMSTESTING itself

**Problem:** LIMSTESTING's `npm run smoke`/`regression` scripts rely on `--grep @tag`, but no spec file had any tags — so "Smoke" vs "Regression" in the portal's form had nothing to actually filter on, and the only real option was the full 99-test/~15-minute file every time.
**Decision:** Added ` @smoke` to the titles of the 7 `PREG-P` (Positive / UI Inventory) tests in `tests/PatientRegistration.spec.js` — title text only, no test logic touched. "Regression" (or no Test Type filter preference) runs the whole file; "Smoke" runs `--grep=@smoke`.
**Reason:** User's explicit choice, after being shown the tradeoff (ignore the distinction vs. add real tags), because a cosmetic "Smoke" that actually runs the full 15-minute suite would be actively misleading.
**Advantages:** "Smoke" is now genuinely fast (~1-2 minutes for 7 tests) and real, not a no-op; matches this project's own existing tagging convention (`npm run smoke` already expected `@smoke` to exist).
**Tradeoffs:** Only Patient Registration has smoke coverage so far; other LIMSTESTING modules still can't be filtered until the same tagging is applied to their spec files (tracked in [docs/TASKS.md](../docs/TASKS.md)).

---

### Run-history persistence: `node:sqlite`, no new dependency, no ORM

**Problem:** Step 2 (`docs/implementation-plan/003-step-02-execution-engine.md`) requires run history to survive a backend restart; the existing in-memory `Map` in `playwrightRunner.service.ts` doesn't. A datastore had to be chosen — previously an open item in `docs/TASKS.md`.
**Decision:** Use Node's built-in `node:sqlite` module (`DatabaseSync`, stable in this project's Node 24) directly, with a small hand-written repository (`backend/src/database/testRunsRepository.ts`) — no external database driver, no ORM.
**Reason:** The implementation-plan doc suggested "SQLite via a lightweight ORM" as an example, not a mandate. This project's standing rule is "do not introduce unnecessary dependencies." Two small tables (`test_runs`, `test_run_logs`) don't need an ORM's abstraction, and `node:sqlite` needs zero new npm packages — strictly smaller than the doc's own suggestion while still meeting its "smallest viable option for single-instance/local deployment" goal.
**Advantages:** Zero new dependencies (nothing to audit, nothing to keep updated); synchronous API keeps the repository code simple (no async ceremony for what's a local file); a single portable `.db` file (git-ignored, path configurable via `DATABASE_PATH`).
**Tradeoffs:** `node:sqlite` requires a recent Node version (this project already assumes Node ≥18 in `package.json engines`, but `node:sqlite` specifically needs Node ≥22.5 — the actual dev machine runs Node 24, so this holds today; worth revisiting `engines` if this project ever needs to run on an older Node). No connection pooling/concurrent-writer story — acceptable, since only one Playwright run (and thus one writer) is ever active at a time by design (see the single-run-lock decision above).

---

### Orphaned in-flight runs are swept to `error` on backend startup

**Problem:** If the backend is killed or crashes while a run's status is `running`, that row would otherwise stay `running` forever — the child process and its in-memory `EventEmitter` are gone and unrecoverable, but the database wouldn't know that. A client requesting that run later would see "running" indefinitely, and `GET /api/test-runs/:id/stream` would have no emitter to attach to.
**Decision:** On every backend startup, before serving any request, `database/db.ts` runs `UPDATE test_runs SET status = 'error', finished_at = ? WHERE status = 'running'`.
**Reason:** This is exactly the "Persistence migration risk" flagged in `docs/implementation-plan/003-step-02-execution-engine.md` — "should be a conscious decision... rather than an accident." Marking these `error` (with whatever log lines were persisted before the crash still intact) is honest and keeps the `GET /api/test-runs/:id/stream` contract simple: a `running` status can now be trusted to always have a live emitter in the current process, no defensive polling/timeout logic needed.
**Advantages:** Simple, verified live (killed the backend mid-run, restarted, confirmed the row correctly became `error` with its partial log preserved — see `plans/COMPLETED_TASKS.md`). Also naturally un-sticks the single-run lock, which is in-memory and already resets to `null` on restart.
**Tradeoffs:** A run that was actually still healthily executing at the OS level when the backend restarted (e.g., backend crashed but the spawned `npx playwright` child kept running as an orphan process) will still be reported as `error` even if that orphaned process eventually would have passed. Acceptable: the backend can no longer observe or control that process either way once its handle is lost.

---

### Extending to Employee Master and Field Boy Master: same pattern, same review

**Problem:** Step 2 requires extending execution coverage beyond Patient Registration to LIMSTESTING's other two automated modules.
**Decision:** Added `"employee-master"` and `"field-boy-master"` entries to `MODULE_SPEC_MAP`, extended `backend/src/services/testConfig.service.ts`'s module list, and tagged 7 representative tests `@smoke` in each of `EmployeeMaster.spec.js` and `FieldBoyMaster.spec.js` — chosen the same way as Patient Registration's set: fast, non-mutating, non-known-defect tests (form load, read-only/dropdown/toggle checks, listing-page navigation), explicitly excluding any test that creates real records in the shared UAT environment (e.g., Field Boy Master's "Create a valid Field Boy record end-to-end" test) or that documents an already-known defect.
**Reason:** Consistency — a reviewer who already understands the Patient Registration `@smoke` set should recognize the same reasoning applied to the other two without re-deriving it. Excluding data-creating tests from `@smoke` avoids a "fast sanity check" run leaving side effects in a shared environment every time it's run.
**Advantages:** Verified live — all 21 smoke tests across the three modules pass (7 + 7 + 7). `GET /api/test-config` now lists all three modules under the single `LIMS` product, matching the architecture proposal's §3 ("Patient Registration, Employee Master, Field Boy Master").
**Tradeoffs:** None beyond what's already tracked — full `@regression` coverage for all three modules was already possible before this step (running the whole file); this step only adds the fast-subset option.

---

### Repository analysis: regex/line-based parsing, not an AST library

**Problem:** Step 3 needs to extract locators, test cases, and test-data shape from LIMSTESTING's hand-written `.js`/`.json` files. A real JS AST parser (`@babel/parser`, `acorn`, etc.) would parse these more robustly than regex.
**Decision:** `backend/src/repository-analysis/` uses targeted regex + line-by-line scanning instead of an AST dependency.
**Reason:** The step doc itself flags "parser brittleness" as an expected, acceptable risk. LIMSTESTING's files follow consistent-enough conventions (`this.NAME = <locator call>;`, `test('ID: title', ...)`) that regex handles the real content correctly, and adding an AST dependency for a read-only, best-effort static-analysis feature is more machinery than the problem needs — consistent with this project's standing "no unnecessary dependencies" rule.
**Advantages:** Zero new dependencies; verified against real content to correctly parse all 63 Patient Registration locators and 99 real test cases (barring the one documented loop-generation gap below).
**Tradeoffs:** Two real gaps found and fixed during verification (title-quote-matching truncation, alphanumeric test-ID segments), plus one accepted, unfixed limitation: tests generated in a runtime `for` loop (e.g. `PREG-BR-001..014`, driven by `testData.titleGenderMap`) collapse into the single static `test(...)` source line — static parsing cannot know the loop will execute 14 times without evaluating the file. Documented rather than worked around (would require actually running/evaluating the spec file, which is out of scope for a static analyzer).

---

### Knowledge base categories: a flexible `string`, not a strict enum

**Problem:** The Step 4 doc's own example category list (`business-rule`/`api`/`validation`/`workflow`/`defect`/`locator`/`test-case`) doesn't fully match LIMSTESTING's real folder/file names (`knowledge/automation/`, `knowledge/module/`, `docs/*-TestPlan.md`).
**Decision:** `KnowledgeEntry.category` is typed as `string`, and `markdownIngester.ts`'s category list mirrors LIMSTESTING's actual folders/files directly (`automation`, `module-overview`, `test-documentation`, etc.) rather than force-fitting them onto the doc's illustrative list.
**Reason:** The doc's list was illustrative, not exhaustive ("e.g."); forcing real content into a category that doesn't describe it would make retrieval by category less useful, not more.
**Advantages:** `GET /api/knowledge?category=` filters on categories that actually mean something for this codebase.
**Tradeoffs:** No compile-time guarantee of valid category values — acceptable, since this is ingested/generated data, not user input requiring strict validation.

---

### Knowledge ingestion: full replace, not per-source diffing

**Problem:** Re-running `POST /api/knowledge/ingest` shouldn't duplicate entries from a previous run.
**Decision:** `ingestKnowledgeBase.ts` fully replaces `knowledge_entries` (`DELETE` then bulk `INSERT`) on every ingestion, rather than tracking and diffing per source file.
**Reason:** With ~400 entries from a full LIMSTESTING checkout, a full rebuild is fast and trivially correct; per-source diffing (tracking which entries came from which file, detecting removed sections) is real complexity that isn't needed yet — no caller depends on knowledge-entry ids being stable across ingestions.
**Advantages:** Simple, verified live (re-ingestion produces the identical entry count, no drift).
**Tradeoffs:** Any external reference to a specific `knowledge_entries` id would break across a re-ingestion (ids are freshly generated each time) — acceptable today since nothing persists such a reference yet; would need revisiting if/when an agent starts citing knowledge-entry ids in stored output.

---

### AI provider: Claude API via `@anthropic-ai/sdk`, non-streaming, server-side refusal fallback

**Problem:** Step 5 requires a real LLM provider integration; the user has no API key yet but wants the full architecture built and verified wherever possible.
**Decision:** `backend/src/ai/providers/AnthropicProvider.ts` uses `@anthropic-ai/sdk`'s `client.beta.messages.create()` (non-streaming), model `claude-opus-5` (default, configurable via `AI_MODEL`), `thinking: { type: "adaptive" }`, and `betas: ["server-side-fallback-2026-07-01"]` + `fallbacks: "default"` so a policy refusal is retried against a fallback model server-side.
**Reason:** User chose Claude API/Anthropic over other providers, and explicitly asked to build the full architecture now rather than wait for a key. Non-streaming was chosen over streaming because Step 5's own "Future Improvements" section defers "streaming responses into the UI" until an agent with genuinely long output exists (none does yet — Step 6+); `AI_MAX_TOKENS` defaults to a modest 4096, well under the range where a request would risk a timeout. The `fallbacks: "default"` scalar form (rather than an explicit fallback-model array) was confirmed present and correctly typed in the installed SDK version (`@anthropic-ai/sdk@0.115.0`) by reading its shipped `.d.ts` files directly before writing any code, rather than trusting a possibly-stale recollection of the API shape.
**Advantages:** Every field used (`stop_reason`, `stop_details.category`, `usage.input_tokens`/`output_tokens`, `fallbacks: "default"`) was verified against the actual installed SDK types, not assumed — `npm run build` (tsc) passed cleanly with real type-checking against the real SDK, giving genuine confidence beyond "it compiles because `any` is involved" for the whole provider layer despite no live API key being available to test the actual HTTP round-trip.
**Tradeoffs:** The live round-trip call (does a real request actually succeed, does the fallback chain actually engage on a real refusal) remains unverified until a real `ANTHROPIC_API_KEY` is supplied — tracked in `plans/KNOWN_ISSUES.md`. Streaming will need to be added once an agent with long-running output exists.

---

### No `ai_provider_config` database table

**Problem:** The Step 5 doc's suggested schema includes an `ai_provider_config` table (provider name, model identifier, non-secret config).
**Decision:** Not implemented. Provider/model/token-limit/timeout configuration lives entirely in environment variables (`AI_MODEL`, `AI_MAX_TOKENS`, `AI_TIMEOUT_MS`).
**Reason:** With exactly one supported provider and no runtime UI to change it, a database table for this would be empty, unused, speculative infrastructure — building for a hypothetical future requirement (multi-provider runtime switching) rather than what Step 5 actually needs today.
**Advantages:** One less table, one less thing that can drift from the env vars that actually control behavior.
**Tradeoffs:** If/when multi-provider runtime switching is actually needed, this table (or equivalent) will need to be added then — deliberately deferred, not forgotten.

---

### `POST /api/ai/health` calls `agentManager.dispatch()`, not `aiService` directly

**Problem:** A trivial connectivity check doesn't strictly need `contextBuilder`/`promptBuilder`/`agentManager` — it could call `aiService.completeWithAI()` directly with a hardcoded prompt.
**Decision:** `postAiHealth` calls `dispatch({ agentType: "health-check", task, module? })`, exercising the full `agentManager → contextBuilder → promptBuilder → aiService` pipeline.
**Reason:** With no Step 6+ agent built yet, `agentManager`/`contextBuilder`/`promptBuilder` would otherwise be dead code with no real caller — routing the one real endpoint through the full pipeline makes it genuine, exercised infrastructure instead of speculative unreachable code, and makes `/api/ai/health` a real integration smoke test rather than a bare ping.
**Advantages:** Verified live: the full pipeline runs (context is pulled, a prompt is assembled) and fails only at the actual provider call when no API key is configured — proving every layer up to the provider boundary works correctly.
**Tradeoffs:** None — this seeded a `"health-check"` prompt template purely for this purpose, which is a reasonable, minimal addition.

---

### Shared `runLogParser.ts` lives in `agents/`, used by both Step 6 and Step 9

**Problem:** Bug Analysis (Step 6) and Self-Healing (Step 9) both need to extract per-test pass/fail evidence from a `TestRun`'s raw log — the exact same parsing problem, and the exact same critical distinction (a genuine assertion failure vs. a real locator-not-found failure) matters to both.
**Decision:** One shared module, `backend/src/agents/runLogParser.ts`, exports `parseRunLog`, `getFailedTests`, `looksLikeStaleAuthPattern`, and `isLocatorNotFoundFailure`. Both `bug-analysis/` and `healing/` import it rather than each implementing their own.
**Reason:** `agents/` already owns "interpreting execution output" conceptually (it's where `playwrightRunner.service.ts` lives); duplicating this logic in two places would risk the two copies drifting out of sync on the exact same hard question (is this a locator problem or not), which the doc itself flags as load-bearing for Step 9's classifier.
**Advantages:** One implementation to get right, verified once against real captured Playwright output (a real `PREG-P-005` assertion failure) and reused with confidence in both agents.
**Tradeoffs:** None significant — `agents/` gains a second file beyond `playwrightRunner.service.ts`, still consistent with its "deterministic execution" charter (parsing execution output is not AI reasoning about it).

---

### Known-defect / dedup keyword matching: anchor on title, strip IDs, require several real overlaps

**Problem:** Step 6's known-defect fast-path matcher and Step 8's duplicate-scenario detector both need a cheap "does this evidence topically match that record" signal. The first version (Step 6) scored `overlap / evidenceWords.size` — live verification against real data found it: (1) matched a real failure to a defect-report *meta-section* ("Not yet tested...") purely on generic words, (2) after excluding meta-sections, still spuriously matched an unrelated real defect (`BUG-PREG-003`) because a short evidence text's word-fraction is trivially inflated by a handful of coincidental overlaps with a long, verbose `content` field.
**Decision:** Score primarily against the candidate's *title* (short, specific), not its full free-text `content` (verbose report boilerplate — "Steps to reproduce", "Expected:" — present in nearly any entry regardless of subject); require a minimum absolute count of overlapping words (3), not just a fraction; strip test/bug ID tokens (`PREG-BR-018`, `BUG-PREG-001`) before tokenizing, since they're identifiers, not topical content; content-only overlaps count for a small fixed bonus, never the primary signal.
**Reason:** The doc's own explicit guidance ("prefer no match over a wrong fast-path match") — live-verified false positives are worse than a missed match, since a wrong fast-path suppresses real analysis of a possibly-new finding.
**Advantages:** Re-verified after the redesign: a real RateType-shaped failure correctly matches `BUG-PREG-001` (score 0.97), the real `PREG-P-005` and two other genuinely unrelated evidence samples correctly match nothing. The same calibration, extracted into a shared `backend/src/utils/wordOverlap.ts`, is reused by Step 8's dedup check (verified there too — matches a real existing test, correctly ignores an unrelated one).
**Tradeoffs:** No real NLP/stemming — a naive trailing-`s` strip is the only tense/plural normalization, so some genuine matches (e.g. differently-inflected verbs) can still be missed. Acceptable given the doc's own "prefer missing a match over a wrong one" framing; a missed match just means "do the full LLM analysis instead," never a wrong suppression.

---

### Workflow comparison keyword matching hit the identical calibration lesson a second time

**Problem:** Step 7's discovered-vs-documented workflow comparison (`discoveryRunner.ts`) initially matched on any single shared significant word, then (after adding stopwords) still spuriously matched "2. Booking Details" (never reached by the walk) to unrelated discovered steps via generic words repeated across nearly every step label in this specific domain ("Details", "page") and, after fixing that, via a word ("rule") I had myself baked into every step label by writing "per business rule N."
**Decision:** Require at least 2 shared significant words (not 1), and add domain-specific structural-word stopwords (`details`, `page`, `rule`, `auto`, `business`, etc.) discovered live rather than guessed upfront.
**Reason:** Same root cause as the known-defect matcher above — a single shared word, however real, is not reliable topical evidence when labels/titles in a domain repeat structural vocabulary. Caught by manually reviewing the comparison output against what the walk actually reached, not by any automated check.
**Advantages:** Final result is honest and correct: agreement on "1. Registration Details" and the Old Patient Search risk section (both genuinely reached), `documented-only` on Booking/Payment/Reprint (genuinely not reached, since `BUG-PREG-008` blocks progress) — exactly matching real app behavior.
**Tradeoffs:** This comparison logic was kept as its own small, local implementation in `discoveryRunner.ts` rather than merged into `utils/wordOverlap.ts`, since its stopword list is domain-specific to workflow-section titles, not generically reusable the way the known-defect/dedup calibration was. Documented as a recurring pattern worth remembering (see `plans/LEARNINGS.md`), not further abstracted.

---

### `entryUrl` added to `PageObjectInfo`; parser widened for ES2022 class fields

**Problem:** Step 7 (and Step 9's target resolution) need to know a module's entry URL to open a live browser session against the right page. Step 3's original parser deliberately excluded `this.url = '...'` from locator extraction (it's not a locator) and never captured it as data at all. Worse: live verification found `PatientRegistrationPage` declares `url = '/patientregister';` as an ES2022 class field (before the constructor), not `this.url = ...` inside it — a real, previously-unknown parser gap, not just a missing feature.
**Decision:** Add `entryUrl: string | null` to `PageObjectInfo`, captured by a widened pattern matching both `this.url = '...'` and the bare class-field form `url = '...'`.
**Reason:** Discovered live: `POST /api/workflow-discovery/run` failed with a real Playwright timeout because the resolved entry URL was `null`, sending the browser to a malformed URL. Fixed at the source (the parser) rather than hardcoding `/patientregister` in `workflowWalker.ts`, since the same real need (module → entry URL) recurs in Step 9's target resolution.
**Advantages:** One extension serves both Step 7 and Step 9; verified the other two page objects (Employee Master, Field Boy Master) simply don't declare a `url` field at all (confirmed by inspection, not another parser bug) — `null` is correct for them.
**Tradeoffs:** None.

---

### `PatientJourney.md`'s module inference was silently `null`

**Problem:** Step 7's comparison feature (`compareRun`) filters documented knowledge by `module`, but `PatientJourney.md`'s filename doesn't contain "PatientRegistration" (unlike every other knowledge file), so `markdownIngester.ts`'s substring-based `inferModule()` silently returned `null` for it — the comparison endpoint returned empty results with no error, until live-checked directly.
**Decision:** Added an explicit `PatientJourney: "patient-registration"` entry to `MODULE_NAME_MAP` rather than trying to make the inference logic fully generic.
**Reason:** This is the one file in the whole `knowledge/` tree that doesn't follow the `<ModuleName><Category>.md` convention; a targeted fix for a known, specific exception is simpler and more honest than a heuristic that would need to guess module affiliation from file content instead of the filename.
**Advantages:** Caught entirely through live verification (an empty comparison result that should have had real agreements/discrepancies) — a good example of why "the endpoint returns something" isn't sufficient verification (see Step 7's own Acceptance Criteria wording).
**Tradeoffs:** Any future non-conforming filename needs the same explicit treatment; acceptable, since it's a one-line addition each time, not a systemic problem.

---

### `retryRunner.ts` is a live DOM-resolution check, not a CLI test re-run with locator override

**Problem:** The Step 9 doc's own Backend Changes section describes `agents/playwrightRunner.service.ts` gaining "a narrow, additive hook: the ability to re-run one specific test... with an injected locator override." LIMSTESTING's tests run via the Playwright CLI as a spawned child process; there is no runtime mechanism to substitute a locator inside a running/queued CLI invocation without either modifying the page-object source (which the doc explicitly forbids for the retry itself) or building a bespoke IPC/env-var override contract into LIMSTESTING's own page objects (an invasive change to a repo this project doesn't own, for a feature LIMSTESTING itself has no use for).
**Decision:** `retryRunner.ts` instead performs a live, isolated check via `domExplorer`: does the candidate selector resolve to exactly one visible element on the real current page. `playwrightRunner.service.ts` was not modified.
**Reason:** The actual load-bearing question a "retry" needs to answer is whether the candidate locator would fix the failure — and for a locator-not-found failure specifically, that reduces to "does this selector now find the right element," which a direct DOM check answers authoritatively without needing to generically replay an arbitrary test's full business-logic assertions (infeasible to do generically; the original test's intent isn't machine-readable beyond its locator usage).
**Advantages:** Verified live and directly: a real correct candidate (`select[name="Title"]`) confirmed resolving to exactly one visible element; a real broken candidate confirmed resolving to zero; a deliberately-ambiguous candidate (`input`) confirmed flagged as resolving to too many (40) to be a clean fix. All three outcomes the confidence-gating logic needs to distinguish are proven to work correctly against live data.
**Tradeoffs:** Not a literal re-execution of the original failing test's assertions — a candidate that resolves to one visible element could, in principle, still be the *wrong* element for reasons a DOM-presence check can't catch (this is exactly the "healed for the wrong reason" risk the doc's own Risks section calls out, and the mitigation — human review of `HealingReport`'s DOM evidence before approval — applies here regardless of retry mechanism).

---

### Step 9 live demo: a standalone scratch page object/spec, never a modification to a real, in-use file

**Problem:** The user explicitly asked to exercise the `approve → apply` write-back live, once, on something reversible. Doing this against a real, in-use LIMSTESTING page object (even a trivial field) would mean first deliberately introducing a bug into a real file just to "heal" it — confusing, and risking an accidental leftover change to code real test coverage depends on.
**Decision:** Created `pages/_HealingDemoScratch.page.js` and `tests/_HealingDemoScratch.spec.js` in LIMSTESTING — new, clearly-marked, underscore-prefixed files referenced by nothing in `MODULE_SPEC_MAP` or any real suite — with one deliberately-wrong locator. Ran it for real (real Playwright CLI invocation, real UAT app, real failure), inserted the real captured log into `test_runs`/`test_run_logs` via the same repository functions the portal itself uses, then drove the real `heal → approve → apply` API sequence against it.
**Reason:** Keeps every stage of the demo genuinely real (a real failure, real classification, real DOM capture, real file write, real re-verified fix) while confining all risk to files that don't affect any real test's behavior or LIMSTESTING's actual coverage, and that are trivially deletable.
**Advantages:** The resulting `apply` diff is exactly one line (verified via direct before/after content diff), and re-running the scratch test after applying confirms the healed locator genuinely fixes the originally-failing test — not just "the code ran without throwing."
**Tradeoffs:** The AI-sourced candidate-generation step itself couldn't be exercised live (no API key) — a manually-curated candidate was seeded directly into the report's `candidate_locators`, itself first confirmed live to actually resolve on the real page before being used, and clearly labeled as manually-curated in its `description` field. The scratch files are left in LIMSTESTING (with the fix applied) for the user to review/keep/delete at their discretion — see `plans/KNOWN_ISSUES.md`.

---

### `playwright` (not `playwright-core`) added as a real backend dependency, reusing the machine's existing browser cache

**Problem:** Step 7 needs to drive a live browser programmatically (Playwright's library API, not its CLI/test-runner). Adding this could mean a fresh, multi-hundred-MB browser download.
**Decision:** Added `playwright@1.61.1` (matching LIMSTESTING's own `@playwright/test` version) to `backend/package.json`.
**Reason:** Playwright caches downloaded browsers in a single OS-global location (`%LOCALAPPDATA%\ms-playwright` on Windows) shared across every project on the machine, regardless of which project's `npm install` triggered the download. Since LIMSTESTING already has this project's own `@playwright/test` installed and its browsers cached, adding `playwright` to the backend was confirmed live to add only 2 packages with no new browser download (verified by timing the install and inspecting the cache directory before/after).
**Advantages:** Zero incremental disk/network cost in this environment; `domExplorer.ts` gets the real Playwright library API (contexts, locators, `ariaSnapshot()`) rather than reimplementing browser automation.
**Tradeoffs:** If this backend is ever deployed somewhere LIMSTESTING's browsers were never cached, the first `playwright` use there would trigger a real download — an environment-specific assumption, not a portable guarantee. Acceptable for this project's current single-machine, local-dev-only deployment model.

---

### AI-failure posture differs deliberately by agent: degrade gracefully (6, 7, 9) vs. fail cleanly (8)

**Problem:** Every specialized agent built in this session (6–9) can hit the identical underlying condition — `ai/aiService.dispatch()` throwing because no `ANTHROPIC_API_KEY` is configured. Steps 6 and 8 initially handled this inconsistently: Step 6's `bugAnalysisAgent` caught it and degraded; Step 8's controller let it propagate uncaught, surfacing as a generic `500` instead of the real `503`— found and fixed during live verification.
**Decision:** Bug Analysis (Step 6), Workflow Discovery (Step 7 — specifically its optional AI-narrative step), and Self-Healing (Step 9 — specifically candidate generation) all catch the AI failure and produce a complete, clearly-labeled degraded result, because the deterministic part each agent does (evidence gathering, browser capture, classification/DOM-capture/confidence-gating) has real standalone value. Test Planning (Step 8) has *no* partial value without a real LLM response — there's nothing meaningful to persist — so its controller explicitly catches `AIServiceError` and surfaces its real status code instead of either crashing generic-500 or fabricating an empty plan.
**Reason:** "AI features are additive, never load-bearing" (this roadmap's own Development Strategy principle) means additive *where there's something to add to* — it doesn't mean every AI-dependent endpoint must return `200` no matter what. A silently-empty "successful" test plan would be more misleading than a clear `503`.
**Advantages:** Consistent, deliberate behavior per agent rather than an accident of whichever code path happened to have a try/catch. Verified live for all four: Step 6 produces a real "AI analysis unavailable" `BugAnalysis` (`201`); Step 7's discovery run completes with `aiNarrative: null` (`201`); Step 8 returns the real `503` (fixed from an initial `500`); Step 9 produces a real `HealingReport` with `candidateLocators: []` (`201`).
**Tradeoffs:** None — this is the correct behavior per agent, not a compromise.
