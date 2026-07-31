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
**Tradeoffs:** No resume-from-disconnect/dedupe if a client's `EventSource` auto-reconnects mid-run (out of scope for v1 — see [plans/KNOWN_ISSUES.md](KNOWN_ISSUES.md)); a hard backend restart loses all in-memory run history.

---

### Tag a representative subset of `PatientRegistration.spec.js` with `@smoke`, in LIMSTESTING itself

**Problem:** LIMSTESTING's `npm run smoke`/`regression` scripts rely on `--grep @tag`, but no spec file had any tags — so "Smoke" vs "Regression" in the portal's form had nothing to actually filter on, and the only real option was the full 99-test/~15-minute file every time.
**Decision:** Added ` @smoke` to the titles of the 7 `PREG-P` (Positive / UI Inventory) tests in `tests/PatientRegistration.spec.js` — title text only, no test logic touched. "Regression" (or no Test Type filter preference) runs the whole file; "Smoke" runs `--grep=@smoke`.
**Reason:** User's explicit choice, after being shown the tradeoff (ignore the distinction vs. add real tags), because a cosmetic "Smoke" that actually runs the full 15-minute suite would be actively misleading.
**Advantages:** "Smoke" is now genuinely fast (~1-2 minutes for 7 tests) and real, not a no-op; matches this project's own existing tagging convention (`npm run smoke` already expected `@smoke` to exist).
**Tradeoffs:** Only Patient Registration has smoke coverage so far; other LIMSTESTING modules still can't be filtered until the same tagging is applied to their spec files (tracked in [docs/TASKS.md](../docs/TASKS.md)).
