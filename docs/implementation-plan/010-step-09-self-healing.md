# Step 9 — Self-Healing

> **Highest-risk step in this roadmap.** This is the only step that can change how a test executes (retrying with a substitute locator). Every safeguard described here (confidence gating, mandatory human approval before any permanent repository change) is a hard requirement of this step's Definition of Done, not a nice-to-have — directly implementing §12 and Appendix A of the architecture proposal as specified, not a weakened version of it.

> **Status: complete (2026-07-31).** Verified live end-to-end against a real, deliberately-broken locator (a standalone scratch page object/spec, never touching real coverage): correct classification separating it from the real `PREG-P-005` assertion failure, real `retryWithCandidate` checks against real selectors, and a full `approve → apply` pipeline that produced one real, precise, git-diffable line change to the scratch file — confirmed by re-running the test that it actually fixes the failure. `apply` proven impossible on a non-approved report. The AI-sourced candidate step was bypassed (no API key) in favor of a manually-curated, live-verified candidate; every other stage is fully real. `retryRunner.ts` implements the "retry" as a live DOM-resolution check rather than a full CLI test re-run — `agents/playwrightRunner.service.ts` was not modified; see `plans/DECISIONS.md`. See `plans/COMPLETED_TASKS.md`.

---

# Goal

Build the Healing Agent: when a Playwright run fails specifically because a locator can't be found (as opposed to a genuine assertion/business-logic failure), attempt to identify why, propose a corrected locator with a confidence score, and — only above a configurable threshold — retry automatically; otherwise, route the finding to a human for review. No healed locator is ever written back into LIMSTESTING's source without explicit human approval.

---

# Objectives

- Detect, specifically, locator-failure-shaped test failures (distinct from assertion failures, timeouts unrelated to locators, or the already-known stale-auth-session pattern from Step 2/6) — misclassifying a real assertion failure as a "locator problem" and attempting to heal it would be actively harmful.
- On a detected locator failure, use the DOM Explorer (built in Step 7, reused here per the roadmap's folder-ownership plan) to capture the current page's real structure.
- Use Step 4's knowledge base (specifically the locator entries from Step 3's repository analysis) to compare "what the test expected" against "what's actually on the page now," and ask the AI Orchestrator (Step 5) for candidate replacement locators with a confidence score per candidate.
- Implement the exact workflow from the architecture proposal's Appendix A: **Playwright Failure → Execution Service → DOM Explorer → Knowledge Engine → Prompt Builder → AI Model → Candidate Locators → Confidence Score → Retry → Healing Report**, ending in **"a healing recommendation is created for QA approval before permanent repository updates."**
- Produce a full audit trail for every healing attempt, successful or not — this is what Step 10's audit/AI-decision logging requirement (§16) needs as an input for this specific capability.

---

# Features

- `locatorFailureClassifier.ts`: given a failed test's error output, determine whether it's a locator-not-found-shaped failure (candidate for healing) vs. anything else (assertion mismatch, network error, the known stale-auth pattern) — a real classification step, not "any failure is a healing candidate."
- `healingAgent.attemptHeal(testRunId, testCaseId)`: orchestrates the full Appendix A sequence for one failed test.
- Confidence-gated retry: **only** above a configured threshold does the system automatically re-run the specific failed test with the candidate locator substituted, in an isolated way that does not modify LIMSTESTING's actual source file mid-run. Below threshold, no automatic retry occurs — the candidate(s) are recorded as a recommendation only.
- A `HealingReport`: `{ testRunId, testCaseId, originalLocator, candidateLocators (with confidence scores), retryAttempted, retryResult, recommendation, approvalStatus }`.
- An explicit, separate, human-gated action to apply an approved healing recommendation as an actual code change to LIMSTESTING's page object — this write-back is its own reviewable action, never automatic, matching Appendix A's closing line precisely.

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/healing/` (**existing `domExplorer.ts` from Step 7, extended**) | `locatorFailureClassifier.ts`, `healingAgent.ts`, `confidenceScorer.ts`, `retryRunner.ts`, `types.ts` |
| `backend/src/ai/templates/` | Add `locatorHealing.prompt.ts` |

---

# APIs

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/test-runs/:id/heal/:testCaseId` | Trigger a healing attempt for one specific locator-failed test within a run |
| GET | `/api/healing-reports/:id` | Retrieve a healing report |
| GET | `/api/healing-reports?status=pending-approval` | List reports awaiting human review |
| POST | `/api/healing-reports/:id/approve` | Human approves a recommendation — **does not** by itself modify LIMSTESTING; marks it ready for the separate write-back action |
| POST | `/api/healing-reports/:id/apply` | Separate, explicit action: apply an *already-approved* recommendation as a real change to the relevant `pages/<Module>.page.js` in LIMSTESTING |

---

# Database changes

- `healing_reports`: `id`, `test_run_id`, `test_case_id`, `original_locator`, `candidate_locators` (JSON, each with confidence score), `classification` (locator-failure / not-locator-failure), `retry_attempted`, `retry_result`, `confidence_threshold_used`, `approval_status` (`pending` / `approved` / `rejected` / `applied`), `approved_by`, `applied_at`.
- `healing_config`: the confidence threshold (configurable, per the proposal's "configurable confidence thresholds" requirement — not hardcoded).

---

# UI changes

- A "Healing Reports" queue view: pending recommendations, each showing original vs. candidate locator(s), confidence, and the DOM Explorer evidence that justified the candidate (screenshot/DOM excerpt) — a reviewer needs to be able to verify the recommendation visually, not just read a locator string and guess.
- Approve/reject actions, and a separate, clearly-distinguished "Apply to repository" action gated on approval already having happened — two distinct clicks for two distinct levels of consequence (approving a recommendation vs. actually changing LIMSTESTING's source).
- Confidence threshold configuration surfaced in an admin/settings area (ties into Step 10's governance features).

---

# Backend changes

- New `healing` capabilities (see Folder changes), extending the `domExplorer.ts` primitive introduced in Step 7.
- `agents/playwrightRunner.service.ts` gains a narrow, additive hook: the ability to re-run one specific test (not the whole file) with an injected locator override, used only by `retryRunner.ts` for the confidence-gated automatic retry — implemented as an isolated, temporary override, never by editing LIMSTESTING's actual page-object file for the retry itself (only the separate, human-approved `apply` action touches real source).

---

# Sequence Diagram

_(directly implementing the architecture proposal's Appendix A)_

```
Playwright Failure (Step 2's execution)
   │
   ▼
Execution Service classifies via locatorFailureClassifier.ts
   │  (not a locator failure) ──▶ stop here, hand off to Step 6's Bug Analyzer instead
   │  (is a locator failure)
   ▼
DOM Explorer (Step 7's domExplorer.ts) captures current page structure
   │
   ▼
Knowledge Engine (Step 4) retrieves historical locator + business context for this element
   │
   ▼
Prompt Builder (Step 5) constructs the healing prompt
   │
   ▼
AI Service (Step 5) submits to the configured LLM
   │
   ▼
Healing Agent receives candidate locators with confidence scores
   │
   ├─ confidence ≥ threshold ──▶ retryRunner.ts retries the one test with the candidate locator
   │                              (isolated override, LIMSTESTING source untouched)
   └─ confidence < threshold ──▶ no automatic retry
   │
   ▼
Execution results logged; HealingReport created, status=pending
   │
   ▼
Human reviews in the Healing Reports queue ──▶ approve/reject
   │
   ▼ (only if approved, via a separate explicit action)
POST /api/healing-reports/:id/apply ──▶ real, reviewable change to LIMSTESTING/pages/<Module>.page.js
```

---

# Data Flow

Matches the Sequence Diagram exactly — this step's data flow *is* Appendix A, implemented rather than paraphrased. The one addition beyond the proposal's own description: every stage's input/output is persisted to `healing_reports` as it happens (not just the final recommendation), so a rejected or low-confidence report is still fully auditable after the fact, not silently discarded.

---

# Dependencies

- Step 7 (Workflow Discovery) — for `domExplorer.ts`, reused as-is.
- Step 5 (AI Orchestrator) — for the LLM call producing candidate locators.
- Step 4 (Knowledge Base) — historical locator/business context.
- Step 2 (Execution Engine) — the failure this whole step reacts to, and the narrow retry-with-override hook.
- Step 6 (Bug Analysis) — its classification logic is a natural sibling to `locatorFailureClassifier.ts`; both should share the same "is this actually X" discipline rather than developing inconsistent heuristics independently.

---

# Acceptance Criteria

- [ ] `locatorFailureClassifier.ts` correctly distinguishes a real locator failure from an assertion failure and from the known stale-auth-session pattern, tested against real historical examples already observed in this project (e.g., the genuine `PREG-P-005` VisitType assertion failure from Step 2's live verification must **not** be classified as a locator failure and must **not** trigger a healing attempt).
- [ ] A deliberately-broken locator (e.g., a scratch/local modification to a test, never committed to LIMSTESTING) is correctly healed: DOM Explorer captures the real page, a correct candidate is proposed with a defensible confidence score.
- [ ] Above-threshold candidates trigger an automatic retry that does not modify any file in LIMSTESTING.
- [ ] Below-threshold candidates never auto-retry, only produce a pending report.
- [ ] `apply` is impossible on a report that hasn't been `approved` first (enforced server-side, not just hidden in the UI).
- [ ] Every healing attempt, regardless of outcome, produces a complete, retrievable `HealingReport`.

---

# Testing Checklist

- [ ] Construct a controlled test case with a deliberately wrong locator (in a scratch copy, not committed to LIMSTESTING) and confirm the full Appendix A pipeline runs and produces a sensible candidate.
- [ ] Confirm a genuine assertion failure (real example: `PREG-P-005`) is correctly *not* picked up by the healing path.
- [ ] Confirm a stale-auth-session-shaped failure (real example: the uniform 7/7 failure observed in Step 2's live verification) is correctly *not* misclassified as a locator failure needing healing.
- [ ] Set the confidence threshold very high; confirm no automatic retries occur even for a good candidate — everything routes to human review.
- [ ] Set it very low (test-only); confirm automatic retry does occur, and confirm LIMSTESTING's actual source file is provably untouched by the retry itself (diff the repo before/after).
- [ ] Approve a report, then call `apply`; confirm the resulting change to the target page object is exactly the approved candidate, nothing more.
- [ ] Attempt `apply` on a non-approved report; confirm it's rejected.

---

# Risks

- **This step can make a test pass for the wrong reason** if a "healed" locator technically finds *an* element but not the *correct* one. Confidence scoring and DOM Explorer evidence attached to every report are the mitigation — a human reviewing a healing report needs enough context to catch this, not just a locator string and a number.
- **Automatic retry, even non-destructive, still consumes execution time/resources** and could mask a real, emerging problem if healing "succeeds" on a symptom repeatedly rather than the underlying cause being fixed. Recommend surfacing a "this test has needed healing N times" signal (ties into Step 6's trend-analysis Future Improvement) so repeated healing is visible, not just individually handled.
- **Write-back to LIMSTESTING is the single highest-consequence action in this entire roadmap** — it's the only point where this system modifies a human-owned, hand-curated repository. The two-step approve/apply split, and requiring `apply` to be a distinct, deliberate action, is non-negotiable.
- **Classifier accuracy is load-bearing.** Every other safeguard assumes the classifier correctly identified "this is a locator problem" in the first place. Under-invest here and the rest of the step's careful gating doesn't matter.

---

# Future Improvements

- Extending automatic (above-threshold) healing beyond a single-test retry to a full-run "heal everything above threshold, report everything below" batch mode — deliberately not in v1, to keep the first implementation's blast radius as small as possible.
- Learning/calibrating the confidence threshold from accumulated approve/reject history, instead of a static configured value.
- Applying approved healings as a proposed pull request in LIMSTESTING's own git workflow, rather than a direct file write — worth revisiting once this capability has enough of a track record to warrant that level of process integration.
