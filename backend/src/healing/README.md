# healing/

`domExplorer.ts` (Step 7) — the capture primitive shared between Workflow Discovery and Step 9's Healing Agent, per the roadmap's folder-ownership convention. Opens one authenticated browser session (via `playwright`, reusing LIMSTESTING's own `auth/.auth-state.json`) and captures full page context: URL, title, an ARIA accessibility snapshot, an interactive-element inventory, and a screenshot.

`DomExplorerSession.assertSafeToClick(locatorName)` is a hard, code-level block (not just a convention) against ever clicking anything matching a submit/save pattern — the primary safeguard for Step 7's non-destructive requirement.

## Step 9 — Self-Healing

Implements the architecture proposal's Appendix A exactly: **Playwright Failure → locatorFailureClassifier → domExplorer → Knowledge Engine → AI Service → Candidate Locators → Confidence Score → retryRunner → HealingReport → human approval → applyHealing**.

- `locatorFailureClassifier.ts` — distinguishes a real locator-not-found failure from a genuine assertion failure and from the known stale-auth-session pattern, reusing `agents/runLogParser.ts`'s heuristics (already verified in Step 6 against real captured failures, including the negative case that must never fire: `PREG-P-005`).
- `healingAgent.ts` — orchestrates the full sequence for one failed test; every attempt (any classification, any outcome) produces a complete, persisted `HealingReport` — the audit trail requirement.
- `confidenceScorer.ts` — normalizes/validates AI-returned candidates (clamped `[0,1]`, sorted descending).
- `retryRunner.ts` — **not** a full re-run of the original test via LIMSTESTING's CLI (that has no runtime hook for locator substitution without editing source). Instead: a live, isolated check via `domExplorer` of the one thing that actually determines whether a locator fix works — does the candidate selector resolve to exactly one visible element on the real current page. `playwrightRunner.service.ts` was deliberately not modified for this — see `plans/DECISIONS.md`.
- `applyHealing.ts` — the single highest-consequence file in this whole roadmap: the only code path that writes to LIMSTESTING's own source. Hard-gated on `approvalStatus === "approved"` (checked server-side, not just hidden in the UI) and performs one precise, targeted string replacement of exactly one locator's selector value — never a full-file rewrite.

Confidence gating (`healingConfig.ts`, `healing_config` table): only a candidate scoring at or above the configurable threshold triggers the automatic retry check; everything else routes to human review only. API: `POST /api/test-runs/:id/heal/:testCaseId`, `GET /api/healing-reports/:id`, `GET /api/healing-reports?status=pending-approval`, `POST /api/healing-reports/:id/approve`, `POST /api/healing-reports/:id/reject`, `POST /api/healing-reports/:id/apply`.
