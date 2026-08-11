# Step 8 — Test Generation

> **Status: complete except one verification gap (2026-07-31).** Dedup logic and the full approval/export gating are verified live. Scenario *generation* itself requires a real LLM call — no `ANTHROPIC_API_KEY` was available, so this specific path is unverified (the endpoint correctly returns `503` in that case, verified). See `plans/KNOWN_ISSUES.md` and `plans/COMPLETED_TASKS.md`.

---

# Goal

Build the Test Planner Agent (§10, §6 "Runtime Workflow" steps 1–3): given a testing goal, turn it into a concrete, reviewable test plan grounded in real app structure (Step 3's repository analysis), real business rules and known defects (Step 4's knowledge base), and real observed workflows (Step 7). This is the first step where the system proposes *new* test coverage rather than analyzing existing runs — output is always a human-reviewed proposal, never auto-committed to LIMSTESTING.

---

# Objectives

- Accept a high-level testing goal (e.g., "cover the discount-approval flow for Patient Registration" or "generate boundary tests for the new field added to Employee Master") and produce a structured test plan: which module, which scenarios, expected behavior, priority — in the same shape/vocabulary LIMSTESTING's own test-design docs already use (`test-design/<Module>/*.md` categories: Functional, Boundary, Negative, Security, Accessibility, Performance).
- Ground every proposed scenario in real inputs: reference actual locators (Step 3), actual documented business rules/validations (Step 4), and actual observed workflow steps (Step 7) — not generic, made-up test ideas disconnected from the real app.
- Explicitly flag proposed scenarios that would duplicate existing coverage (cross-reference Step 3's parsed test-case list) vs. genuinely new coverage.
- Output a **plan**, not code — matching this whole roadmap's "no code generation" constraint even once implemented; turning an approved plan into an actual spec file addition is deliberately a separate, human-driven activity (or a later step, explicitly out of scope here — see Future Improvements).

---

# Features

- `testPlannerAgent.plan(goal, module)`: assembles context (module's locators + business rules + known defects + workflow map) via Step 5's `contextBuilder`, and produces a structured `TestPlan` (list of `ProposedScenario`).
- Each `ProposedScenario`: `{ title, category (Functional/Boundary/Negative/Security/Accessibility/Performance), steps[], expectedResult, priority, groundedIn (which knowledge/workflow/locator entries it's based on), duplicatesExisting (test-case id, if any) }` — the `groundedIn` field is what makes this auditable rather than a black-box suggestion.
- A review/approval workflow: a generated `TestPlan` starts in `proposed` status; a human marks individual scenarios `approved`/`rejected`/`needs-revision` before anything is considered actionable.
- Export an approved plan in a form a human implementer can work from directly (e.g., matching the structure of LIMSTESTING's existing `test-design/*.md` files), so approved output slots into that repo's existing conventions rather than inventing a new format.

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/planner/` (**existing placeholder → implemented**) | `testPlannerAgent.ts`, `planExport.ts`, `types.ts` |
| `backend/src/planner/README.md` | Replace placeholder content, same convention as Steps 2/4's README updates |
| `backend/src/ai/templates/` | Add `testPlanning.prompt.ts` |

---

# APIs

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/test-plans` | Submit a goal + module, generate a `TestPlan` (status: `proposed`) |
| GET | `/api/test-plans/:id` | Retrieve a plan and its scenarios |
| PATCH | `/api/test-plans/:id/scenarios/:scenarioId` | Set a scenario's review status (`approved`/`rejected`/`needs-revision`) + optional reviewer notes |
| GET | `/api/test-plans/:id/export` | Export the approved subset of a plan in LIMSTESTING's `test-design/*.md`-compatible format |

---

# Database changes

- `test_plans`: `id`, `goal`, `module`, `status`, `created_at`.
- `proposed_scenarios`: `id`, `test_plan_id`, `title`, `category`, `steps` (JSON), `expected_result`, `priority`, `grounded_in` (JSON — references into `knowledge_entries`/`repository_snapshots`), `duplicates_existing_test_id` (nullable), `review_status`, `reviewer_notes`.

---

# UI changes

- A "Generate Test Plan" flow: enter a goal + pick a module, view the resulting scenarios grouped by category, approve/reject/request-revision per scenario, export the approved set.
- Each scenario's `groundedIn` references should be clickable/inspectable (links back to the specific knowledge entry, locator, or workflow step that justified it) — this is what turns "AI suggested a test" into something a QA engineer can actually trust and verify quickly, not just accept blindly.

---

# Backend changes

- New `planner` implementation (see Folder changes), built on `backend/src/ai` (Step 5), `backend/src/knowledge` (Step 4), `backend/src/repository-analysis` (Step 3), `backend/src/workflow-discovery` (Step 7).
- No changes to `agents/playwrightRunner.service.ts` — this step never executes anything, only proposes.

---

# Sequence Diagram

```
POST /api/test-plans { goal: "...", module: "patient-registration" }
   │
   ▼
testPlannerAgent.ts
   ├──▶ contextBuilder (Step 5) queries:
   │       knowledge/ (business rules, validations, known defects)
   │       repository-analysis snapshot (existing locators, existing test-case ids)
   │       workflow-discovery (observed workflow steps)
   ▼
agentManager.dispatch("test-planning", { goal, context }) ──▶ AI Orchestrator (Step 5)
   │
   ▼
LLM response ──▶ parsed into ProposedScenario[] ──▶ deduped against existing test-case ids
   │
   ▼
persisted (test_plans, proposed_scenarios), status=proposed ──▶ returned for human review
```

---

# Data Flow

1. A user (QA engineer, or eventually a manager per the proposal's multi-role framing) submits a goal + module.
2. `testPlannerAgent` gathers grounded context from Steps 3/4/7 for that module.
3. The AI Orchestrator (Step 5) generates candidate scenarios.
4. Each candidate is checked against Step 3's known test-case list for duplication before being persisted.
5. The plan is returned in `proposed` status; a human reviews each scenario individually.
6. Approved scenarios can be exported in a LIMSTESTING-compatible format for a human to actually implement as real spec code — implementation itself is not automated by this step.

---

# Dependencies

- Step 5 (AI Orchestrator).
- Step 4 (Knowledge Base) and Step 3 (Repository Analysis) — for grounding and dedup.
- Step 7 (Workflow Discovery) — for realistic scenario steps matching actual observed app behavior, not assumed behavior.

---

# Acceptance Criteria

- [ ] A generated plan for a real goal (e.g., covering an under-tested area of Patient Registration) produces scenarios that reference real, verifiable `groundedIn` sources — not generic boilerplate a reviewer can't trace back to anything.
- [ ] At least one generated scenario, when checked, correctly identifies an overlap with an existing real test case (proves the dedup check works, not just exists).
- [ ] The approval workflow correctly gates export — an unapproved scenario never appears in `GET /api/test-plans/:id/export`.
- [ ] Exported output is structurally consistent with LIMSTESTING's existing `test-design/*.md` categorization (Functional/Boundary/Negative/Security/Accessibility/Performance), so it's usable by someone already familiar with that repo's conventions.

---

# Testing Checklist

- [ ] Generate a plan for Patient Registration with a specific, narrow goal; manually review scenario quality and grounding.
- [ ] Approve a subset of scenarios, reject others, export; confirm only approved ones appear.
- [ ] Generate a plan for a goal deliberately overlapping heavily with existing coverage (e.g., "test the Title dropdown defaults"); confirm the dedup flag fires against the real existing `PREG-P-006`/similar test case.
- [ ] Confirm `groundedIn` references resolve to real, currently-existing knowledge/repository entries (not dangling references).

---

# Risks

- **Plausible-but-wrong scenarios.** Same category of risk as Step 6's hallucination risk, arguably higher stakes here since approved output could become real test code someone implements. The `groundedIn` requirement and mandatory human approval gate are the mitigations — no scenario should be exportable without a reviewer having looked at it.
- **Scope creep toward code generation.** It will be tempting, once this step exists, to also auto-generate the actual spec file. That is explicitly out of scope for this step (and this entire roadmap, per its stated non-goals) — resist bundling it in without a deliberate, separate decision to do so.
- **Duplicate-detection quality** depends entirely on Step 3's repository analysis being accurate and current — a stale snapshot could let true duplicates through undetected.

---

# Future Improvements

- Automated conversion of an *approved* scenario into an actual draft spec file (still human-reviewed before merge) — a natural but deliberately separate future step, not bundled into this one.
- Goal suggestions driven by Step 6's Bug Analysis findings (e.g., "this area has produced 3 recent defects, consider expanding coverage here") — ties Bug Analysis's output back into Test Planning as an input, closing a useful loop, but requires both steps to already be stable first.
- Multi-module goals (a single goal spanning more than one module) — v1 scopes generation to one module at a time for simplicity.
