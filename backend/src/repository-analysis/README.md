# repository-analysis/

Parses the LIMSTESTING checkout into a structured `RepositorySnapshot`: page-object locators (`pages/*.page.js`), spec test cases (`tests/*.spec.js`), and test-data fixtures (`test-data/*.json`).

Lightweight regex/line-based parsing, not an AST library — deliberate, since LIMSTESTING's own files are hand-written and not perfectly uniform (see `plans/DECISIONS.md`). Known limitation: template-literal test titles (e.g. the `PREG-BR` loop-generated tests) don't extract cleanly since the title-matching regex stops at the first embedded quote character.

`snapshotBuilder.ts` combines all three parsers into one `RepositorySnapshot`, persisted via `database/repositorySnapshotsRepository.ts` and served at `POST/GET /api/repository-analysis/snapshot*`. The knowledge base (Step 4) ingests the latest snapshot as its locator/test-case/test-data entries.
