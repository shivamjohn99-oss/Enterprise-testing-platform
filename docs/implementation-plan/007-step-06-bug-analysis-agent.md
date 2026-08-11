# Step 6 — Bug Analysis Agent

> **Status: complete (2026-07-31).** Verified live against real historical failures — the fast-path correctly matches a RateType-shaped failure to `BUG-PREG-001` and correctly never matches the real `PREG-P-005` assertion failure. See `plans/COMPLETED_TASKS.md`.

---

# Goal

Build the Bug Analyzer Agent (§10, §14): given a failed test run, correlate the available evidence (logs, screenshots, error context, known-defect knowledge) into a probable root cause, severity, and recommendation — read-only analysis, no autonomous action. This is deliberately the first *specialized* agent built, because it's the lowest-risk: it produces a report for a human to read, it cannot change what a test does or write to any repository.

---

# Objectives

- Given a `TestRun` id (from Step 2) with a failure, produce a structured root-cause analysis.
- Ground that analysis in real evidence: the run's captured log/error output, and Step 4's knowledge base (especially the `defect` category — LIMSTESTING already has substantial hand-written bug reports to draw on and cross-reference against).
- Distinguish, where possible, "this matches an already-known, documented defect" from "this looks new" — directly addressing the real pattern already observed in Step 2's verification (a stale-auth-session failure that uniformly affected every test, vs. a single genuine defect).
- Output a report a QA engineer or developer can act on without re-doing the investigation themselves.

---

# Features

- `bugAnalysisAgent.analyze(testRunId)`: pulls the failed run's log output (Step 2), queries Step 4's knowledge base for defect entries matching the failing module/test, and asks the AI Orchestrator (Step 5) to synthesize a root-cause hypothesis.
- Structured output: `{ probableRootCause, severity, matchesKnownDefect (id, if any), confidence, evidenceUsed[], recommendation }`.
- A "known defect" fast-path: before invoking the LLM at all, do a direct match against Step 4's defect entries (e.g., by error message similarity) — if there's a strong direct match, surface it immediately and cheaply; only fall through to full LLM analysis when there isn't an obvious match. This keeps cost/latency down for the common case (a failure that's already documented) and reserves the LLM for genuinely novel failures.
- Batch mode: analyze every failure in a completed run, not just one test at a time (a Regression run can have several failures at once).

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/bug-analysis/` (**new**) | `bugAnalysisAgent.ts`, `knownDefectMatcher.ts` (the fast-path direct-match logic), `types.ts` |
| `backend/src/ai/templates/` | Add `bugAnalysis.prompt.ts` template (per Step 5's template-registry convention) |

---

# APIs

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/test-runs/:id/analyze` | Trigger bug analysis for a completed (failed) run; returns immediately with an analysis id (analysis itself may take a few seconds — LLM call) |
| GET | `/api/test-runs/:id/analysis` | Retrieve the analysis result(s) for a run, once available |

---

# Database changes

- `bug_analyses`: `id`, `test_run_id`, `test_case_id` (which specific test within the run, if the run had multiple failures), `probable_root_cause`, `severity`, `matches_known_defect_id` (nullable, references `knowledge_entries`), `confidence`, `evidence_used` (JSON), `recommendation`, `created_at`.

---

# UI changes

- On `RunTestPage`'s (or the Step 2 run-history view's) result display: for a failed run, an "Analyze" action that triggers `POST /api/test-runs/:id/analyze` and then renders the structured result (root cause, severity, known-defect link if matched, recommendation) once ready.
- Visually distinguish "matches a known, already-documented defect" from "new finding requiring review" — this distinction is the single most useful thing this agent provides day-to-day.

---

# Backend changes

- New `bug-analysis` module (see Folder changes), built on `backend/src/ai` (Step 5).
- No changes to `agents/playwrightRunner.service.ts` — this step only reads a completed run's data, it doesn't affect execution.

---

# Sequence Diagram

```
POST /api/test-runs/:id/analyze
   │
   ▼
bugAnalysisAgent.ts
   ├──▶ fetch run log/evidence (Step 2's test_runs / test_run_logs)
   ├──▶ knownDefectMatcher.ts ──▶ query knowledge/ (category=defect) for direct matches
   │        │
   │        ├─ strong match found ──▶ return fast-path result (no LLM call)
   │        └─ no strong match ──▶ continue
   ▼
agentManager.dispatch("bug-analysis", { evidence, candidateDefects }) ──▶ (Step 5's AI Orchestrator)
   │
   ▼
LLM response ──▶ parsed into structured BugAnalysis ──▶ persisted (bug_analyses) ──▶ returned
```

---

# Data Flow

1. A run completes with a failure (Step 2). A human (or, later, an automated trigger) requests analysis.
2. `bugAnalysisAgent` gathers the run's evidence: log output, exit code, which specific test(s) failed.
3. `knownDefectMatcher` checks Step 4's knowledge base for a strong direct match first (cheap, fast, no LLM cost).
4. If no strong match, the evidence + a bounded set of candidate/related knowledge entries go through Step 5's `agentManager` → `contextBuilder` → `promptBuilder` → `aiService` pipeline.
5. The LLM's response is parsed into the structured `BugAnalysis` shape, persisted, and returned.
6. The UI renders it against the relevant run.

---

# Dependencies

- Step 5 (AI Orchestrator) — this is the first consumer of `aiService`/`agentManager`.
- Step 4 (Knowledge Base) — specifically the `defect` category populated from LIMSTESTING's existing bug reports.
- Step 2 (Execution Engine) — needs real run data (logs, evidence) to analyze.

---

# Acceptance Criteria

- [ ] Given a run whose failure matches an already-documented LIMSTESTING defect (e.g., a re-run of the known `PREG-BR-018`/`BUG-PREG-001` RateType issue, if reproduced), the fast-path known-defect match fires and the result correctly links to that defect — without an LLM call.
- [ ] Given a run with a genuinely novel failure, a full analysis is produced with a plausible root cause and no known-defect match.
- [ ] Given a run whose failure is actually a stale-auth-session symptom (the pattern already observed live in Step 2's verification — uniform "element not found" across unrelated locators), the agent's output should at minimum surface this as a distinct pattern worth flagging (even if full auto-detection of this specific case is a Future Improvement, the analysis shouldn't confidently report it as an unrelated one-off app defect).
- [ ] Every analysis is retrievable after the fact via `GET /api/test-runs/:id/analysis`.

---

# Testing Checklist

- [ ] Run a known-failing smoke test (e.g., the already-observed `PREG-P-005` VisitType default issue from Step 2's live verification), trigger analysis, manually review the output for plausibility.
- [ ] Confirm the fast-path (no LLM call, verify via `ai_call_logs` row count staying at zero for that analysis) triggers when a strong known-defect match exists.
- [ ] Confirm a full LLM-backed analysis is logged in `ai_call_logs` with real token usage.
- [ ] Trigger analysis for a run that hasn't finished yet (or doesn't exist) — confirm a clean error, not a crash.
- [ ] Batch-analyze a Regression run with multiple failures; confirm each failure gets its own analysis record.

---

# Risks

- **Hallucinated root causes.** An LLM confidently stating a plausible-sounding but wrong root cause is worse than no analysis, because it can misdirect a human's investigation. Mitigate via: always surfacing `evidenceUsed` alongside the conclusion (so a human can verify), a `confidence` field, and treating this agent's output as a *recommendation*, never as an authoritative verdict written back anywhere automatically.
- **Known-defect matcher false positives.** An overly loose match could suppress a genuinely new (but superficially similar) failure by mis-attributing it to an old, already-triaged defect. Tune matching conservatively — prefer "no match, do full analysis" over a wrong fast-path match.

---

# Future Improvements

- Automatic analysis triggered immediately on any run completing with failures, rather than requiring a manual click.
- Explicit stale-session detection as its own fast-path check (uniform failure across unrelated locators, early in a run) — flagged as a candidate above; not required for this step's Definition of Done, but a natural, low-risk next enhancement given it was observed as a real recurring pattern.
- Trend analysis across multiple runs of the same test (e.g., "this test has failed intermittently 3 of the last 10 runs") — needs enough historical run data (Step 2's persistence) to be meaningful.
