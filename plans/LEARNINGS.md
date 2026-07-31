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
