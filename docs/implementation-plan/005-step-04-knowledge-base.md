# Step 4 — Knowledge Base

> **Status: complete (2026-07-31).** Verified live against the real LIMSTESTING checkout — 409 entries ingested, all 12 real `BUG-PREG-*` defects individually retrievable, re-ingestion confirmed idempotent. See `plans/COMPLETED_TASKS.md` for the full verification record.

---

# Goal

Build the Knowledge Engine (§10, §14 of the architecture proposal): a queryable store of business rules, APIs, validations, workflows, edge cases, and known defects, so every later AI agent retrieves *sourced, specific* context instead of relying on an LLM's general knowledge or a raw prompt with no grounding. This step still involves no LLM calls — it's retrieval infrastructure, not generation.

---

# Objectives

- Ingest Step 3's repository-analysis snapshots (locators, test cases, test-data) into the knowledge store.
- Ingest LIMSTESTING's existing hand-written knowledge artifacts as-is: `knowledge/business-rules/*.md`, `knowledge/api/*.md`, `knowledge/validation/*.md`, `knowledge/workflow/*.md`, `knowledge/automation/*.md`, and the `docs/*-BugReport.md` / `docs/*-TestCases.md` files — this repo already has substantial hand-curated knowledge; the job here is to make it retrievable, not to re-derive it.
- Provide a retrieval API: "give me everything relevant to module X" / "everything relevant to field Y" / "known defects matching Z" — structured enough for Step 5's agents to consume programmatically, not just full-text dumps.
- Keep provenance on every retrieved fact (which source file it came from) — required for any AI agent output later to be traceable back to a real source rather than looking fabricated.

---

# Features

- An ingestion pipeline that reads: the latest repository-analysis snapshot (Step 3) + LIMSTESTING's markdown knowledge files, and normalizes them into a common `KnowledgeEntry` shape (`{ id, module, category, title, content, sourceFile, sourceType, ingestedAt }`).
- A retrieval API supporting filtering by module, category (business-rule / api / validation / workflow / defect / locator / test-case), and free-text search.
- A re-ingestion trigger (manual for now — matches Step 3's manual snapshot trigger) so the knowledge base can be refreshed after LIMSTESTING changes or a new snapshot lands.
- Provenance preserved on every entry (source file + line range where applicable).

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/knowledge/` (**existing placeholder → implemented**) | `ingestion/` (`markdownIngester.ts`, `snapshotIngester.ts`), `retrieval/` (`knowledgeRetriever.ts`), `types.ts` |
| `backend/src/knowledge/README.md` | Replace placeholder content with what's actually implemented (matches the convention already used for `backend/src/agents/README.md` in Step 2) |

---

# APIs

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/knowledge/ingest` | Re-run ingestion from the latest repository snapshot + LIMSTESTING's markdown knowledge files |
| GET | `/api/knowledge?module=&category=&q=` | Retrieve knowledge entries by filter/search |
| GET | `/api/knowledge/:id` | Retrieve a single entry with full provenance |

---

# Database changes

- `knowledge_entries`: `id`, `module`, `category`, `title`, `content`, `source_file`, `source_type`, `ingested_at`.
- If free-text search quality matters beyond basic `LIKE`/substring matching, this is the natural point to introduce a search-appropriate index (e.g., a full-text index in the chosen DB, or an embedding-based retrieval store) — treated as an implementation detail of `knowledgeRetriever.ts`, not a new architectural layer; don't over-build this ahead of actual need.

---

# UI changes

- Optional: a simple knowledge-browser view (search + filter by module/category) for humans to sanity-check what's been ingested. Not required for Step 5+ to function (those consume the API directly), but valuable for building trust in what the AI agents will be grounded on.

---

# Backend changes

- New `knowledge` ingestion/retrieval implementation (see Folder changes).
- No changes to `repository-analysis` or `agents/playwrightRunner.service.ts` — this step only *consumes* Step 3's output.

---

# Sequence Diagram

```
POST /api/knowledge/ingest
   │
   ▼
snapshotIngester.ts ──▶ reads latest repository-analysis snapshot (Step 3)
markdownIngester.ts ──▶ reads LIMSTESTING/knowledge/**/*.md, docs/*-BugReport.md, docs/*-TestCases.md
   │
   ▼
normalize → KnowledgeEntry[] ──▶ persisted (knowledge_entries)

GET /api/knowledge?module=patient-registration&category=defect
   │
   ▼
knowledgeRetriever.ts ──▶ filtered query ──▶ KnowledgeEntry[] with provenance
```

---

# Data Flow

1. Ingestion is triggered (manually, via API).
2. `snapshotIngester.ts` pulls the latest repository-analysis snapshot and converts locators/test-cases/test-data into `KnowledgeEntry` records (category: `locator`, `test-case`, `test-data`).
3. `markdownIngester.ts` walks LIMSTESTING's `knowledge/`, and relevant `docs/*.md` files, converting each document (or logical section within one) into `KnowledgeEntry` records (category: `business-rule`, `api`, `validation`, `workflow`, `defect`).
4. All entries are persisted, replacing (not just appending to) the previous ingestion's entries for the same source, so re-ingestion doesn't accumulate stale duplicates.
5. Any consumer (a human via an optional UI, or an AI agent starting in Step 5) retrieves via the filtered query API.

---

# Dependencies

- Step 3 (Repository Analysis) — primary structured input.
- Step 1 (Foundation) — backend scaffold, database from Step 2.
- LIMSTESTING's existing `knowledge/` and `docs/` markdown content — this step assumes that content continues to exist and be reasonably current; it doesn't create it.

---

# Acceptance Criteria

- [ ] Ingestion successfully processes both a repository snapshot and LIMSTESTING's markdown knowledge files without manual cleanup of the output.
- [ ] Retrieval by module returns entries from all applicable categories (not just one source type).
- [ ] Every retrieved entry carries accurate provenance (source file, and source type of snapshot vs. markdown).
- [ ] Re-running ingestion doesn't duplicate entries — a second ingestion pass replaces the first's output for the same sources.
- [ ] A spot-check: retrieving `module=patient-registration, category=defect` surfaces the real, already-documented defects from `docs/PatientRegistration-BugReport.md` (e.g., the known RateType/BUG-PREG-001-style entries), not an empty or generic result.

---

# Testing Checklist

- [ ] Trigger ingestion, confirm entry counts roughly match the number of source markdown files + parsed snapshot items (sanity check, not exact equality).
- [ ] Query by module for each of the three automated modules; confirm non-empty, relevant results for each.
- [ ] Query by category `defect` for Patient Registration; manually cross-check a sample of returned entries against `docs/PatientRegistration-BugReport.md`.
- [ ] Re-run ingestion twice in a row with no source changes; confirm entry count is stable (no duplication).
- [ ] Query with a filter combination that should return nothing (e.g., a nonexistent module); confirm an empty result, not an error.

---

# Risks

- **Markdown ingestion is lossy by nature.** Converting free-form prose docs into structured entries risks losing nuance a human reader would catch (e.g., a caveat buried mid-paragraph). Mitigate by keeping full `content` + provenance on every entry, so downstream consumers (and humans) can always go back to the source rather than trusting the ingested summary as the sole truth.
- **Retrieval quality is only as good as the query.** Naive substring/keyword search will miss semantically-relevant entries that don't share exact wording. This is an acceptable v1 limitation (explicitly deferred below), but should be flagged, not silently assumed to be "good enough" forever.

---

# Future Improvements

- Semantic/embedding-based retrieval instead of keyword search, if keyword search proves insufficient once Step 5+ agents are actually using this in practice (don't build this speculatively ahead of that evidence).
- Automatic re-ingestion triggered by Step 3's snapshot process, rather than two separate manual triggers.
- Versioned knowledge entries (track how a business rule's documented behavior changed over time) — not needed until there's a real use case for historical comparison.
