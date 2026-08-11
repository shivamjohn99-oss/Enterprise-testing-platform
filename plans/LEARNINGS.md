# Learnings

---

**Learning:** `npm create vite@latest <dir> -- --template react-ts` refuses to scaffold into a non-empty directory when run non-interactively — it silently cancels rather than prompting.
**Applies to:** Any future re-scaffolding or scaffolding a second app into this monorepo.
**How to apply:** Create the target directory empty (or delete/empty it first) before invoking `create-vite`, then re-add any extra subfolders afterward.

---

**Learning:** The latest published versions of `eslint` (10.x) and `typescript` (7.x) were, at the time of this scaffold, ahead of what key ESLint tooling (`eslint-plugin-react`, `typescript-eslint`) supports.
**Applies to:** Any future dependency bump in this repo.
**How to apply:** Before pinning to "latest", check peer-dependency ranges of `eslint-plugin-react`/`typescript-eslint` specifically — they tend to lag major-version releases of `eslint`/`typescript`. See [DECISIONS.md](DECISIONS.md) and [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

---

**Learning:** Mixing a shared `tsconfig.base.json`'s `module`/`moduleResolution` with Vite's generated `tsconfig.app.json`/`tsconfig.node.json` (which set their own `module: "nodenext"` etc. for bundler mode) produces a TS5095/TS5109 conflict.
**Applies to:** Any shared base tsconfig in a monorepo mixing a bundler-based frontend with a Node-based backend.
**How to apply:** Keep `module`/`moduleResolution` out of the shared base config; set them per-package instead, since frontend (bundler) and backend (NodeNext) legitimately need different values.

---

**Learning:** `child_process.spawn("npx.cmd", args, { cwd })` throws a synchronous `spawn EINVAL` on this Windows machine (Node 24) — spawning a `.cmd` shim without `shell: true` doesn't reliably work here, contrary to some online advice that `npx.cmd` alone is enough on Windows.
**Applies to:** Any future `child_process.spawn` call targeting an npm-installed CLI (npx, or any `.cmd`/`.bat` shim) on Windows.
**How to apply:** Use `spawn("npx", args, { cwd, shell: process.platform === "win32" })` — plain command name plus `shell: true` on Windows — rather than trying to guess the right `.cmd`/`.exe` suffix. Args stay as a normal array either way; `shell: true` doesn't reopen the injection risk here since we're still passing an array, not a concatenated string.

---

**Learning:** A synchronous throw from `spawn()` (like the EINVAL above) happening *after* `activeRunId` was already set, but *before* the `child.on(...)` handlers were attached, left `activeRunId` permanently stuck — every subsequent run request got a `409` forever, with no automatic recovery short of restarting the backend process.
**Applies to:** Any "set a lock, then do a fallible thing, then release the lock in a callback" pattern.
**How to apply:** Wrap the fallible synchronous step in its own `try/catch` that clears the lock and surfaces a clean error, rather than assuming failures will only ever arrive via the async callback. Caught live during verification (see [plans/COMPLETED_TASKS.md](COMPLETED_TASKS.md)) — fixed in `playwrightRunner.service.ts` before this shipped, but worth remembering for the next lock-then-async-operation pattern written in this codebase.

---

**Learning:** A LIMSTESTING run that fails *every single test* with "element not found" on totally unrelated locators (first name input, a select, a button, a search box) is the signature of a stale login session (`auth/.auth-state.json`), not a real app-wide defect — the page under test is silently the login page, not the form.
**Applies to:** Interpreting any future test-run result from this integration, for any module.
**How to apply:** A uniform 100%-fail result is a strong signal to check/regenerate the auth state before concluding the app is broken. Documented in [docs/SETUP_GUIDE.md](../docs/SETUP_GUIDE.md) so it doesn't have to be rediscovered.

---

**Learning:** A regex character class like `[^'"` ]*` (exclude any of the three quote characters) truncates a title early when the string is single-quoted but contains a *different* quote character embedded inside it — e.g. `'Title defaults to "Mr." on fresh load'` gets cut at the first `"`, not at the closing `'`. This isn't a template-literal-interpolation problem; it silently breaks plain quoted strings too.
**Applies to:** Any regex-based parsing of quoted string literals from source code (this project's `repository-analysis/specParser.ts`, and any future static analyzer over hand-written source).
**How to apply:** Capture the *opening* quote character in a group, then match everything up to that *same* character reappearing: `(['"` ])((?:(?!\1).)*)\1`, not a character class excluding all quote types. Caught live during Step 3 verification by cross-checking parsed `@smoke` test counts (5 of 7 expected) against the real spec file — a silent under-count, not a crash, so it would not have been caught by lint/build alone. Always spot-check a parser's output against ground truth (here: `npx playwright test --list`), not just "does it run without throwing."

---

**Learning:** Regex ID patterns like `[A-Z]+-[A-Z]+-\d+` assume every hyphen-delimited segment is pure letters, but real-world IDs mix letters and digits (e.g. `PREG-A11Y-001`, where `A11Y` is alphanumeric).
**Applies to:** Any future ID-extraction regex over human-written identifiers.
**How to apply:** Use `[A-Z][A-Z0-9]*` per segment (starts with a letter, then any alphanumeric) rather than `[A-Z]+`, unless the ID format is verified to never mix digits into a segment. Also caught via the same real-data cross-check as above, not by lint/build.

---

**Learning:** When trusting a skill's cached API documentation for a fast-moving SDK (Claude API), it's worth directly reading the installed package's own shipped `.d.ts` files before writing code against it, even when the skill's docs look current — an installed version can differ from what any cached doc describes, and doing so once (`grep` across `node_modules/@anthropic-ai/sdk/**/*.d.ts` for the specific fields/params about to be used) is cheap insurance against writing code that looks plausible but doesn't type-check or doesn't match runtime behavior.
**Applies to:** Any integration with a third-party SDK, especially ones under active development (beta features, frequent API revisions).
**How to apply:** After installing a new SDK dependency, grep its own type definitions for the exact fields/parameters/method signatures about to be used (this session: confirmed `fallbacks: 'default'` is validly typed, `stop_details.category`, `usage.input_tokens`/`output_tokens`, and `beta.messages.create()`'s signature all matched the installed `@anthropic-ai/sdk@0.115.0` before writing `AnthropicProvider.ts`) rather than relying solely on cached/recalled documentation.

---

**Learning:** A word-overlap "does this evidence match that record" heuristic scored as `overlap / evidenceText.size` (fraction of the *evidence's* vocabulary) is trivially fooled by short evidence texts and long, verbose candidate content — common QA-report boilerplate ("Expected:", "Steps to reproduce") overlaps with almost any evidence purely by chance. This bit twice in one session: once in Step 6's known-defect matcher (matched a real failure to a bug-report *meta-section*, then to an unrelated real defect after the first fix), and again in Step 7's workflow comparison (matched unrelated documented sections via generic structural words like "Details" and, after fixing that, via a word — "rule" — I had myself baked into every step label).
**Applies to:** Any future keyword/word-overlap matching in this codebase, or any codebase.
**How to apply:** Anchor scoring on the candidate's short, specific *title*, not its long free-text content; require a minimum absolute count of overlapping words (not just a fraction of a possibly-tiny evidence set); strip identifiers (test/bug IDs) before tokenizing; expect to discover domain-specific structural stopwords ("Details", "page", "rule") only by reviewing real output against ground truth, not by guessing a stopword list upfront. Extracted into a shared `backend/src/utils/wordOverlap.ts` once the pattern recurred a second time (Step 8's dedup check) — see `plans/DECISIONS.md`.

---

**Learning:** A regex that only matches `this.propertyName = value;` misses the increasingly common ES2022 class-field syntax `propertyName = value;` declared directly in the class body (no `this.`, no constructor). `PatientRegistrationPage`'s real `url = '/patientregister';` field was invisible to the Step 3 parser for this exact reason, silently breaking Step 7's entry-URL resolution (a real Playwright timeout against a malformed URL) until caught live.
**Applies to:** Any regex-based parser over modern JS/TS class bodies in this project or elsewhere.
**How to apply:** When parsing class member assignments, match both `(?:this\.)?propertyName\s*=\s*value` forms unless it's confirmed the codebase never uses class fields. Don't assume constructor-only assignment style from a partial read of a file — verify against the specific property being parsed.

---

**Learning:** Playwright's browser binaries are cached once per machine (`%LOCALAPPDATA%\ms-playwright` on Windows), shared across every project regardless of which project's `npm install` triggered the download — adding the `playwright` package to a second project on the same machine that already has Playwright installed elsewhere (here: LIMSTESTING) does not re-download browsers.
**Applies to:** Any future addition of Playwright (or `playwright-core`) to a new package on a machine where another project already uses it.
**How to apply:** Before assuming a fresh Playwright dependency means a large download, check the OS-standard cache directory first and/or just try the install and check its size/duration — confirmed live in this session (2 packages added, no browser download, in a machine where LIMSTESTING already had Playwright installed).

---

**Learning:** Simulating a "real" test run for verification purposes (inserting directly into `test_runs`/`test_run_logs` via the same repository functions the application itself uses, bypassing only the specific entry point being tested) is a legitimate, honest way to exercise downstream code paths that depend on persisted state, when the normal entry point can't produce that state in this environment (here: no `MODULE_SPEC_MAP` entry for a one-off scratch spec, no desire to add one and remove it just for a demo).
**Applies to:** Any future verification scenario where the "front door" flow into a feature isn't available or appropriate to use for a one-off test, but the feature itself needs real, realistic upstream data to exercise properly.
**How to apply:** Insert through the same repository/persistence functions the real code path uses (not hand-crafted SQL, not a mocked object) so the downstream code under test sees data indistinguishable from a real run — while being explicit and honest in documentation/reporting about which specific step was bypassed and why.
