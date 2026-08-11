# Step 3 — Repository Analysis

> **Status: complete (2026-07-31).** Verified against real LIMSTESTING content — all 63 Patient Registration locators and all 99 real test cases accounted for (minus one documented, accepted limitation: 14 loop-generated tests collapsing into their single static source line). See `plans/COMPLETED_TASKS.md` for the full verification record.

---

# Goal

Before any AI agent can usefully reason about the application under test, something needs to turn LIMSTESTING's raw source (Page Objects, spec files, test-data fixtures) into structured metadata a program can query — not prose a human has to re-read every time. This step builds that static analyzer. It produces *data*, not intelligence; no AI/LLM call happens in this step.

---

# Objectives

- Parse LIMSTESTING's `pages/*.page.js` (Page Object Model files) into a structured map of locators per page/module.
- Parse `tests/*.spec.js` into a structured map of test cases (id, title, tags, describe-block grouping, module).
- Parse `test-data/*.json` fixtures into a structured map of known field values/boundaries per module.
- Store this structured output somewhere Step 4 (Knowledge Base) can ingest it — this step's output is Step 4's primary input.
- Do all of this **read-only** — this step never modifies anything in LIMSTESTING.

---

# Features

- A locator extractor: for each `pages/<Module>.page.js`, produce `{ module, locators: [{ name, selectorKind, selectorValue }] }`. Handles this repo's actual patterns (plain Playwright locators, the `selectReactOption`/`selectRmscOption`-style custom dropdown helpers already established there per the project's own `playwright-best-practices` conventions).
- A test-case extractor: for each `tests/<Module>.spec.js`, produce `{ module, testId, title, tags, describeGroup, filePath, lineNumber }` — reusing the `PREG-P-001`-style id convention already embedded in test titles across this repo.
- A test-data extractor: for each `test-data/<Module>.json`, produce a structured summary of what fixture data exists and what it covers (valid values, boundary values, security payloads — per the project's own `test-data` skill conventions).
- A single "repository snapshot" artifact combining all three, versioned/timestamped, that Step 4 consumes.

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/repository-analysis/` (**new**) | `pageObjectParser.ts`, `specParser.ts`, `testDataParser.ts`, `snapshotBuilder.ts`, `types.ts` |
| `backend/src/repository-analysis/README.md` (**new**) | What this folder does and does not do (read-only, no AI) — same documentation convention as the existing `backend/src/agents/README.md` |

No changes to LIMSTESTING itself in this step.

---

# APIs

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/repository-analysis/snapshot` | Trigger a fresh analysis pass over the configured LIMSTESTING checkout; returns the snapshot id |
| GET | `/api/repository-analysis/snapshot/:id` | Retrieve a previously generated snapshot |
| GET | `/api/repository-analysis/snapshot/latest` | Convenience accessor for the most recent snapshot |

---

# Database changes

- `repository_snapshots`: `id`, `created_at`, `source_path`, `payload` (JSON — the combined locator/test-case/test-data map). Uses whatever datastore Step 2 selects.

---

# UI changes

- None required for this step to be functionally complete. Optionally, a simple "Repository Snapshot" admin view showing snapshot history and a diff between the two most recent snapshots (useful for spotting when LIMSTESTING's structure has drifted) — defer unless there's a concrete need.

---

# Backend changes

- New `repository-analysis` module (see Folder changes). No changes to `agents/playwrightRunner.service.ts` or any existing execution code — this step is purely additive.

---

# Sequence Diagram

```
Trigger (manual/API call)
   │
   ▼
snapshotBuilder.ts
   ├──▶ pageObjectParser.ts  ──▶ reads LIMSTESTING/pages/*.page.js
   ├──▶ specParser.ts        ──▶ reads LIMSTESTING/tests/*.spec.js
   └──▶ testDataParser.ts    ──▶ reads LIMSTESTING/test-data/*.json
   │
   ▼
combined snapshot ──▶ persisted (repository_snapshots) ──▶ available via API
```

---

# Data Flow

1. A snapshot is triggered (manually via the API, or later on a schedule/webhook — not required for this step).
2. Each parser reads its slice of LIMSTESTING's filesystem (path from the same `LIMS_TESTING_PROJECT_PATH` config the Execution Service already uses) and returns structured data.
3. `snapshotBuilder.ts` combines the three outputs into one versioned snapshot and persists it.
4. Step 4's ingestion process reads the latest snapshot as one of its inputs.

---

# Dependencies

- Step 1 (Foundation) — backend scaffold.
- `LIMS_TESTING_PROJECT_PATH` config, already established in Step 2.
- No dependency on Step 2's execution capability itself — this step only *reads* LIMSTESTING's source files, it doesn't need to run anything.

---

# Acceptance Criteria

- [ ] Running the analyzer against the current LIMSTESTING checkout produces a snapshot covering all three currently-automated modules (Patient Registration, Employee Master, Field Boy Master).
- [ ] The locator map for at least Patient Registration is manually spot-checked against `pages/PatientRegistration.page.js` for accuracy (no missed or misattributed locators).
- [ ] The test-case map's ids/titles match what `npx playwright test --list` reports for the same files (cross-check against Step 2's existing tooling).
- [ ] Snapshots are retrievable by id and as "latest" via the API.
- [ ] No file in LIMSTESTING is modified by any part of this step.

---

# Testing Checklist

- [ ] Run the analyzer against LIMSTESTING; diff the resulting locator map against a hand-count of locators in one page object file.
- [ ] Run the analyzer twice with no changes to LIMSTESTING in between; confirm the two snapshots are structurally identical (deterministic output).
- [ ] Modify a test file's title in a scratch branch of LIMSTESTING (not committed), re-run, confirm the change is reflected — then discard the scratch change.
- [ ] Confirm the API returns `404` for an unknown snapshot id, and a sensible empty/error state if no snapshot has ever been generated yet.

---

# Risks

- **Parser brittleness.** LIMSTESTING's page objects and specs are hand-written, not generated — the parser needs to tolerate the real variety already present (see the repo's own `page-object-model` and `coding-standards` skills for the conventions actually in use) rather than assuming a single rigid pattern. Expect to iterate the parser as edge cases in real files are found.
- **Staleness.** A snapshot is only as fresh as the last time it was generated — if LIMSTESTING changes and no new snapshot is triggered, Step 4's knowledge base silently serves outdated structure. This step doesn't need to solve staleness (a scheduling/webhook trigger is a Future Improvement), but it should be a known, documented limitation, not a hidden one.

---

# Future Improvements

- Automatic snapshot triggering (e.g., on a schedule, or on detecting LIMSTESTING has new commits) instead of manual/API-triggered only.
- Diffing between snapshots to surface "what changed in the app's structure since last time" as a first-class feature, not just raw data.
- Extending analysis to LIMSTESTING's `knowledge/`, `test-design/`, and `docs/*-BugReport.md` files as additional structured inputs (currently Step 4 ingests those directly as prose; a later pass could structure them too).
