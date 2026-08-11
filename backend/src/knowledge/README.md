# knowledge/

Ingests and retrieves structured knowledge for the AI orchestrator (Step 5) to draw on. Two sources feed `knowledge_entries`:

- `ingestion/snapshotIngester.ts` — turns the latest `RepositorySnapshot` (Step 3) into `locator`/`test-case`/`test-data` entries.
- `ingestion/markdownIngester.ts` — walks LIMSTESTING's real `knowledge/<topic>/*.md` and `docs/*BugReport.md`/`*TestCases.md` files, splitting each on `## ` headers so individual entries (e.g. one `BUG-PREG-008` defect) are independently retrievable. `category` is a flexible `string`, not a strict enum — it mirrors LIMSTESTING's actual folder/file names (`business-rule`, `api`, `validation`, `workflow`, `automation`, `module-overview`, `defect`, `test-documentation`), not an illustrative list.

`ingestKnowledgeBase.ts` orchestrates both ingesters, assigns ids, and fully replaces `knowledge_entries` (see `plans/DECISIONS.md` — simpler than per-source diffing, still satisfies "re-ingestion doesn't duplicate"). Requires a repository snapshot to already exist.

`retrieval/knowledgeRetriever.ts` is what `ai/contextBuilder.ts` calls to pull bounded, relevant context into a prompt. API: `POST /api/knowledge/ingest`, `GET /api/knowledge?module=&category=&q=`, `GET /api/knowledge/:id`.
