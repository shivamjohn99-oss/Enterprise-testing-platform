# bug-analysis/

The Bug Analyzer Agent (Step 6) — read-only analysis of a completed, failed `TestRun`. Never changes what a test does or writes to any repository.

`bugAnalysisAgent.analyzeRun(testRunId)` parses the run's log via `agents/runLogParser.ts` (shared with Step 9's healing classifier), then for each failed test:

1. **Stale-auth check first** — if the whole run matches the uniform-failure-across-unrelated-locators signature (`runLogParser.looksLikeStaleAuthPattern`), every failure in that run is reported as that pattern, not as N independent findings.
2. **Known-defect fast path** (`knownDefectMatcher.ts`) — a conservative keyword-overlap match against Step 4's `defect`-category knowledge entries for the module. A strong match short-circuits before any LLM call — cheap, fast, no `ai_call_logs` row.
3. **Full LLM analysis** — only when neither of the above applies. Calls `ai/agentManager.dispatch("bug-analysis", ...)`, expects a JSON-shaped response (`ai/templates/bugAnalysis.prompt.ts` instructs the model accordingly), and falls back to a clearly-labeled "unparseable"/"unavailable" result if the response isn't valid JSON or the AI call itself fails — this agent never silently swallows an AI failure into a confident-looking analysis.

Every analysis (fast-path, stale-auth, or full LLM) is persisted to `bug_analyses`. API: `POST /api/test-runs/:id/analyze`, `GET /api/test-runs/:id/analysis`.
