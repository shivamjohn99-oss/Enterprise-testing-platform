# Step 7 — Workflow Discovery

> **Status: complete (2026-07-31).** Verified live against the real UAT app — an 8-step non-destructive capture, confirmed via the real `BUG-PREG-010` crash that no record was created, and a correct agreement/discrepancy comparison against `PatientJourney.md`. See `plans/COMPLETED_TASKS.md`.

---

# Goal

Build the DOM Explorer Agent (§13) in its discovery role, and use it to map real user workflows/journeys through the LIMS application — grounding what Step 8 (Test Generation) plans and what Step 9 (Self-Healing) will later use for live locator re-discovery. This step introduces live browser interaction with the app under test for the first time in this roadmap (Steps 1–6 either don't touch the live app, or only run LIMSTESTING's own existing, already-reviewed tests).

---

# Objectives

- A DOM Explorer capability that can open a browser session against the live UAT app (reusing LIMSTESTING's existing auth session) and capture rich page context: HTML structure, ARIA labels, visible text, screenshots, URL, and interactive-element inventory — exactly the capture scope described in §13.
- Use that capability to walk defined entry points (starting with Patient Registration, since it's the only module with a full existing workflow doc — `LIMSTESTING/knowledge/workflow/PatientJourney.md`) and produce a structured, step-by-step workflow map.
- Cross-reference discovered reality against LIMSTESTING's existing hand-written workflow documentation — surface where they agree and where the app has drifted from what's documented, rather than blindly trusting either source.
- Feed discovered workflow maps into Step 4's knowledge base (as a new `workflow` category entry, supplementing what was ingested from markdown) so Step 8 can plan realistic tests against real, current app structure.

---

# Features

- `domExplorer.capture(url)`: navigates to a URL (using LIMSTESTING's `auth/.auth-state.json` session, the same asset Step 2's Execution Engine already depends on and already knows can go stale — see Risks) and returns a structured `PageCapture` (DOM snapshot, ARIA tree, screenshot, interactive elements).
- `workflowDiscovery.walk(entryPoint, steps[])`: drives the DOM Explorer through a defined sequence (e.g., "load Patient Registration form" → "fill Registration Details" → "Booking Details appears on the same page" — matching the real, already-known non-wizard behavior documented in LIMSTESTING's own `PREG-P-008` test) and assembles a `WorkflowMap`.
- An optional AI summarization pass (via Step 5's `aiService`) that turns a raw `WorkflowMap` into a human-readable narrative, for comparison against the existing prose in `PatientJourney.md` — the capture/walk itself stays deterministic; AI is used only for the human-readability layer, not for deciding what was on the page.
- **Non-destructive by default**: workflow discovery observes and fills fields to see resulting UI state, but does not perform a final "Save"/"Submit" that would create real records in the shared UAT environment, unless explicitly using LIMSTESTING's own established test-data conventions for avoiding UAT data collisions (per that repo's own `test-data` skill/conventions) and only when a step's goal specifically requires observing post-submit behavior.

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/healing/domExplorer.ts` (**new — shared with Step 9**) | The capture primitive (`capture(url)`). Lives under `healing/` per the roadmap's folder convention (§13 groups DOM Explorer with the Healing Agent), even though this step uses it for discovery, not healing — Step 9 reuses this same module rather than duplicating it. |
| `backend/src/workflow-discovery/` (**new**) | `workflowWalker.ts`, `workflowSummarizer.ts` (AI pass), `types.ts` |
| `backend/src/ai/templates/` | Add `workflowSummary.prompt.ts` |

---

# APIs

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/workflow-discovery/run` | Trigger a discovery walk for a given entry point/module; returns a discovery-run id |
| GET | `/api/workflow-discovery/run/:id` | Retrieve a discovery run's resulting `WorkflowMap` (+ AI narrative, once generated) |
| GET | `/api/workflow-discovery/compare/:id` | Diff a discovery run's result against the corresponding existing LIMSTESTING knowledge-base workflow entry |

---

# Database changes

- `workflow_discovery_runs`: `id`, `module`, `entry_point`, `status`, `captured_map` (JSON), `ai_narrative`, `started_at`, `finished_at`.
- New `knowledge_entries` rows (Step 4's existing table) with `category = "workflow"`, `source_type = "discovered"` — distinct from the existing `source_type = "markdown"` entries ingested directly from `PatientJourney.md`, so the two provenances stay distinguishable.

---

# UI changes

- A "Workflow Discovery" view: pick a module/entry point, trigger a run, view the resulting step-by-step map (with screenshots) alongside the existing documented workflow for comparison.
- Surface discrepancies (documented-but-not-observed steps, or observed-but-undocumented steps) prominently — this comparison is the main value of this step, not the raw capture itself.

---

# Backend changes

- New `healing/domExplorer.ts` (shared primitive) and `workflow-discovery/` module.
- No changes to `agents/playwrightRunner.service.ts` — this is a separate browser-driving path from the deterministic Playwright-CLI execution in Step 2 (discovery needs interactive, inspectable control a spawned CLI process doesn't offer; it drives a browser directly, e.g., via Playwright's library API rather than its test-runner CLI).

---

# Sequence Diagram

```
POST /api/workflow-discovery/run { module: "patient-registration" }
   │
   ▼
workflowWalker.ts
   ├──▶ domExplorer.capture(entryUrl) ──▶ PageCapture (DOM, ARIA, screenshot)
   ├──▶ perform next defined step (fill/click, non-destructive)
   ├──▶ domExplorer.capture(...) again ──▶ next PageCapture
   │        (repeat for each defined step)
   ▼
WorkflowMap { steps: PageCapture[] }
   │
   ▼
workflowSummarizer.ts ──▶ agentManager.dispatch("workflow-summary", map) ──▶ AI narrative
   │
   ▼
persisted (workflow_discovery_runs) + ingested into knowledge_entries (category=workflow, source_type=discovered)
```

---

# Data Flow

1. A discovery run is triggered for a module (starting with Patient Registration).
2. `workflowWalker` drives a live, authenticated browser session through a predefined, non-destructive step sequence, capturing full page context at each step via `domExplorer`.
3. The resulting `WorkflowMap` is optionally summarized into prose by an AI call (Step 5's orchestrator), for readability alongside the existing hand-written doc.
4. Both the raw map and the narrative are persisted and also pushed into Step 4's knowledge base as a new `workflow` entry.
5. A human reviews the comparison view to confirm the discovered reality matches (or update the record of where it doesn't) what's already documented.

---

# Dependencies

- Step 5 (AI Orchestrator) — for the narrative-summarization pass (the capture/walk itself has no hard AI dependency, but this step's full value includes the comparison, which needs the summarizer).
- Step 4 (Knowledge Base) — both as a source (existing `PatientJourney.md`-derived entries to compare against) and a destination (new discovered entries).
- Step 2's LIMSTESTING auth-session dependency (`auth/.auth-state.json`) — same asset, same staleness risk already documented in Step 2.

---

# Acceptance Criteria

- [ ] A discovery run against Patient Registration's entry point produces a `WorkflowMap` with at least as many steps as `PatientJourney.md` describes.
- [ ] The comparison view correctly identifies at least one point of agreement and (if one exists) at least one discrepancy between discovered and documented workflow — validated by manual review, not just "the endpoint returns something."
- [ ] No discovery run creates a real, persisted record in the live UAT application (verified by checking the app's data after a run, not just trusting the code's intent).
- [ ] The captured `PageCapture` data is rich enough that Step 9 can later reuse `domExplorer.ts` as-is for healing, without needing to extend its capture scope.

---

# Testing Checklist

- [ ] Run discovery against Patient Registration; manually review the resulting screenshots/DOM captures against the real app for accuracy.
- [ ] Manually review the AI-generated narrative against `PatientJourney.md` for a sanity check (not identical wording, but not contradictory either).
- [ ] Confirm via the live app (or its data layer) that no run created a persisted registration record.
- [ ] Re-run discovery twice in a row against an unchanged app; confirm the two `WorkflowMap`s are structurally consistent (proves the walker isn't flaky/nondeterministic in a way that would undermine trust in later comparisons).
- [ ] Deliberately point discovery at a stale auth session (reuse the same failure mode already seen in Step 2) and confirm this produces a clearly-labeled failed/incomplete run, not a `WorkflowMap` that silently captures a login page as if it were the real form.

---

# Risks

- **This is the first step in the roadmap that drives the live application directly**, outside of LIMSTESTING's own already-reviewed, already-safe test suite. The non-destructive constraint (see Features) is the primary safeguard and must be enforced in code (e.g., a hard block on any locator matching a final-submit control unless a step is explicitly and deliberately marked as submit-safe), not left as a convention someone might forget.
- **Auth staleness**, as already seen in Step 2 — a discovery run against a stale session will "succeed" in navigating but capture garbage (a login page). The acceptance criteria above require this to be detectable, not just possible to happen unnoticed.
- **Drift between discovery runs and reality over time** — a `WorkflowMap` is a snapshot, same caveat as Step 3's repository snapshots. No automatic staleness handling is required in this step (Future Improvement), but it should be understood as a snapshot, not a live source of truth.

---

# Future Improvements

- Extend discovery to Employee Master and Field Boy Master (only Patient Registration is required for this step's Definition of Done, since it's the only module with existing documented workflow to validate against).
- Scheduled/automatic re-discovery to catch drift without a human remembering to re-trigger it.
- Feeding discovered-but-undocumented steps back as suggested edits to LIMSTESTING's own `knowledge/workflow/*.md` files, with human review before any such edit is actually applied (writing back to LIMSTESTING's docs is out of scope for this step — it only ever produces new entries in the portal's own knowledge base).
