# ITDose Enterprise Autonomous Testing Platform — Implementation Roadmap

_Source: `ITDose_Enterprise_Autonomous_Testing_Platform_Architecture_Proposal_v1.pdf` (v1.0, Shivam Srivastava). This document translates that architecture proposal into a phased, buildable implementation plan grounded in the codebase as it actually exists today._

## 1. Overall Architecture

```
Enterprise Portal (React + TypeScript)
  → Express Backend
    → Execution Service        (deterministic — spawns/tracks Playwright)
    → AI Orchestration Layer   (AI Service, Agent Manager, Prompt Builder,
                                 Context Builder, Memory, Specialized AI Agents)
      → Test Planner Agent
      → Knowledge Agent
      → Bug Analyzer Agent
      → Healing Agent (+ DOM Explorer Agent)
      → Report Agent
    → Existing Playwright Framework (LIMSTESTING — untouched, reused as-is)
      → Allure / Excel / Screenshots / Videos
  → Enterprise Dashboard
```

Playwright remains the deterministic execution engine (per the proposal's "Why We Are Not Replacing Playwright" — section 4). AI never executes browser actions directly; it plans, retrieves knowledge, analyzes, and recommends. Execution and AI reasoning are architecturally separate so the deterministic path keeps working even if every AI feature is disabled.

## 2. Where we actually are today

This is not a from-zero plan. Two things already exist and are working, verified against the real LIMSTESTING project:

- **The portal itself** (`frontend/`, `backend/`, `shared/` — npm workspaces, React+Vite+TS frontend, Express+TS backend), including a working "Run Test" form driven by backend config (`GET /api/test-config`).
- **A real, working Execution Service slice**: `backend/src/agents/playwrightRunner.service.ts` spawns the Playwright CLI against a local LIMSTESTING checkout (`LIMS_TESTING_PROJECT_PATH`), for the Patient Registration module, with a whitelist-mapped module→spec/browser→project resolver, a single-run-at-a-time lock, and Server-Sent-Events log streaming (`POST /api/test-runs`, `GET /api/test-runs/:id/stream`). Verified end-to-end against the live UAT app.

**Update (2026-07-31): Steps 1 through 9 are all now complete.** Step 1 was re-verified with no gaps. Step 2 was extended to cover all three LIMSTESTING modules with real persistence. Steps 3–5 built the repository-analysis → knowledge-base → AI-orchestrator foundation. Steps 6–9 built all four specialized agents (Bug Analysis, Workflow Discovery, Test Planner, Self-Healing) on top of it, each verified live — including, for Step 9, a real end-to-end write-back to a scratch LIMSTESTING file, approved and applied through the real API. See `plans/COMPLETED_TASKS.md` for the full record. Only Step 10 (Enterprise Features) remains, and the live Claude API round-trip (Step 5, and indirectly Steps 6/8) is still pending a real `ANTHROPIC_API_KEY` — see `plans/KNOWN_ISSUES.md`.

## 3. Folder-ownership convention (read this before implementing any step)

The scaffold already has `backend/src/{agents,planner,worker,report,knowledge}/`. The architecture proposal's "Specialized AI Agents" (section 10) don't map 1:1 onto those — this plan resolves the mapping explicitly so there's no ambiguity when a step says "add a file to X":

| Existing/new folder | Owns | Proposal section |
| --- | --- | --- |
| `backend/src/agents/` | **Deterministic** execution only (already has `playwrightRunner.service.ts`). Not for AI agents. | §5 Execution Service, §10 Execution Agent |
| `backend/src/ai/` (**new**, Step 5) | AI infrastructure: provider-agnostic `aiService`, `agentManager`, `promptBuilder`, `contextBuilder`, `memory` | §9 AI Orchestration Layer |
| `backend/src/planner/` | Test Planner Agent (uses `backend/src/ai`) | §10 Test Planner Agent |
| `backend/src/knowledge/` | Knowledge Engine — retrieval API over ingested business rules/APIs/validations | §10 Knowledge Agent, §14 |
| `backend/src/repository-analysis/` (**new**, Step 3) | Static analysis of the LIMSTESTING repo (page objects, specs, test-data) that feeds `knowledge/` | prerequisite for §14 |
| `backend/src/bug-analysis/` (**new**, Step 6) | Bug Analyzer Agent | §14 |
| `backend/src/healing/` (**new**, Step 9) | Healing Agent + DOM Explorer Agent | §12, §13 |
| `backend/src/worker/` | Background/async job execution once a real queue is needed (beyond today's single in-memory run) | §5 Execution Service |
| `backend/src/report/` | Report Agent — role-specific reports, wraps LIMSTESTING's existing Allure/Excel output | §15 |

`backend/src/agents/` staying execution-only (not renamed to something like `execution/`) is a deliberate choice to avoid a disruptive rename of code that already works and is verified — see [plans/DECISIONS.md](../../plans/DECISIONS.md) in the portal repo for the original reasoning behind that folder's existence.

## 4. Development strategy

- **One phase = one mergeable increment.** Every step below ends in something that runs, is testable, and is small enough to commit and review on its own — no step bundles multiple unrelated capabilities.
- **AI features are additive, never load-bearing for the deterministic path.** A user can always run a real Playwright test through the portal even with every AI feature (Steps 5–9) disabled or failing. This mirrors the proposal's own separation (§7 AI Integration Strategy).
- **Knowledge before intelligence.** Steps 3–4 (repository analysis, knowledge base) exist specifically so Steps 5–9's AI agents have real, sourced context to reason over instead of hallucinating from a bare prompt. This ordering is a deliberate deviation from the proposal's own Phase list (§17), which sequences the AI Test Planner (its Phase 5) before a distinct knowledge-ingestion phase — in practice, a planner or healer without ingested repo/business context is not usefully "AI-orchestrated," it is a plain LLM call with no grounding.
- **Risk increases through the roadmap, on purpose.** Bug Analysis (Step 6) is read-only (analyze, don't act) and ships before Self-Healing (Step 9), which can affect what a test does. Human-in-the-loop review gates are non-negotiable for anything that writes back to a repository (§12: "healing recommendation is created for QA approval before permanent repository updates" — implemented as-specified, not weakened).
- **Every step is git-committed and reviewed independently.** No step depends on uncommitted work from a later step.

## 5. Complete implementation roadmap

| # | Step file | What it delivers | New AI capability? |
| - | --- | --- | --- |
| 1 | `002-step-01-foundation.md` | Portal scaffold, tooling, `/api/health` — **complete** | No |
| 2 | `003-step-02-execution-engine.md` | `POST /api/test-runs` + SSE streaming for all 3 LIMSTESTING modules, SQLite-persisted run history — **complete** | No |
| 3 | `004-step-03-repository-analysis.md` | Static analyzer that maps LIMSTESTING's page objects, specs, and test-data into structured metadata — **complete** | No (structural parsing only) |
| 4 | `005-step-04-knowledge-base.md` | Knowledge Engine: ingest repository-analysis output + LIMSTESTING's own `knowledge/*.md`, expose a retrieval API — **complete** | No (retrieval, not generation) |
| 5 | `006-step-05-ai-orchestrator.md` | AI Orchestration Layer: AI Service, Agent Manager, Prompt Builder, Context Builder, Memory, provider abstraction — **complete except the live LLM round-trip** | **Yes — first LLM call in the system** |
| 6 | `007-step-06-bug-analysis-agent.md` | Bug Analyzer Agent: correlates failure evidence → probable root cause, severity, ownership — **complete** | Yes (read-only analysis) |
| 7 | `008-step-07-workflow-discovery.md` | Maps real user journeys/workflows in the LIMS app (DOM Explorer's discovery mode, ahead of self-healing) — **complete** | Yes (AI-assisted, human-reviewed) |
| 8 | `009-step-08-test-generation.md` | Test Planner Agent: turns a testing goal + workflow/knowledge context into a concrete, human-approved test plan — **complete except live generation** | Yes |
| 9 | `010-step-09-self-healing.md` | Healing Agent + DOM Explorer: locator-failure → candidate locators → confidence-gated retry → QA-approved healing report — **complete, verified end-to-end including a real write-back** | Yes (highest-risk step — gated) |
| 10 | `011-step-10-enterprise-features.md` | Auth/RBAC, encrypted secrets, audit/AI-decision logging, approval workflows, Executive Dashboard, Report Agent role-specific outputs | No (governance/UI, wraps prior AI output) |

## 6. Phase dependency graph

```
Step 1 (Foundation)
   │
   ▼
Step 2 (Execution Engine) ──────────────┐
   │                                     │
   ▼                                     │
Step 3 (Repository Analysis)             │
   │                                     │
   ▼                                     │
Step 4 (Knowledge Base)                  │
   │                                     │
   ▼                                     │
Step 5 (AI Orchestrator) ◀───────────────┘   (needs real execution results to reason about)
   │
   ├──────────────┬───────────────┐
   ▼              ▼               │
Step 6            Step 7          │
(Bug Analysis)    (Workflow       │
   │              Discovery)      │
   │                 │            │
   │                 ▼            │
   │              Step 8          │
   │              (Test           │
   │              Generation)     │
   │                 │            │
   └────────┬────────┘            │
            ▼                     │
      Step 9 (Self-Healing) ◀─────┘  (needs Bug Analysis's evidence-correlation + Workflow Discovery's DOM Explorer)
            │
            ▼
      Step 10 (Enterprise Features)
```

Steps 6 and 7 can be built in parallel once Step 5 lands (both only depend on the AI Orchestration Layer, not on each other). Step 8 depends on Step 7 (needs discovered workflows to plan realistic new tests against). Step 9 depends on both Step 6 (root-cause correlation logic is reused for healing confidence scoring) and Step 7 (DOM Explorer is introduced there). Step 10 depends on everything, since it's the governance/visibility layer over all prior output.

## 7. High-level timeline

Rough estimates, one engineer working with AI-assisted development, each step including its own testing before moving on. These are planning inputs, not commitments:

| Step | Estimate |
| --- | --- |
| 1 — Foundation | 0.5 day (mostly closing documentation/testing gaps on existing work) |
| 2 — Execution Engine | 2–3 days (extend to 2 more modules, add persistence) |
| 3 — Repository Analysis | 2–3 days |
| 4 — Knowledge Base | 3–4 days |
| 5 — AI Orchestrator | 4–5 days (first external LLM integration — budget extra for provider auth/config/error handling) |
| 6 — Bug Analysis Agent | 3–4 days |
| 7 — Workflow Discovery | 4–5 days |
| 8 — Test Generation | 4–5 days |
| 9 — Self-Healing | 5–7 days (highest-risk step; confidence-threshold tuning takes real iteration) |
| 10 — Enterprise Features | 5–7 days (auth/RBAC is inherently multi-part) |

**Total: roughly 6–8 calendar weeks** for one engineer, before any Phase-9/10-style "Enterprise Rollout" hardening beyond what Step 10 covers.

## 8. Milestones

- **M1 — Portal can run a real test and show a real result** (end of Step 2): already reached, this session.
- **M2 — The system understands the app under test** (end of Step 4): knowledge is queryable, not just stored as prose in LIMSTESTING's `docs/`.
- **M3 — First AI-generated output ships** (end of Step 6): a human can read an AI-written root-cause analysis for a real failure.
- **M4 — AI proposes new tests, a human approves them** (end of Step 8).
- **M5 — Self-healing operates under a confidence gate, fully audited** (end of Step 9).
- **M6 — Enterprise-ready**: auth, RBAC, audit trail, executive dashboard (end of Step 10).

## 9. Definition of Done — applies to every phase

A step is not "done" until **all** of the following hold, in addition to whatever that step's own document specifies:

1. Every new file/folder listed in that step's "Folder changes" section exists and matches the described responsibility.
2. Every API listed in that step's "APIs" section is implemented, documented in `docs/API_DESIGN.md` and `api/openapi.yaml` (per the portal's existing standing rule), and manually verified (not just unit-tested) at least once.
3. `npm run lint` and `npm run build` pass with zero errors across all workspaces.
4. The step's own "Testing Checklist" has been executed and its results recorded.
5. For any step touching the LIMSTESTING repository: changes there are reviewed as a separate, minimal diff (see Step 3+'s convention of never modifying LIMSTESTING's test logic, only reading from it or adding narrowly-scoped metadata the way Step 2 added `@smoke` tags).
6. The portal's own documentation/plans/logs system is updated (`docs/CHANGELOG.md`, `plans/DECISIONS.md` for any new architectural choice, `plans/COMPLETED_TASKS.md`, `logs/activity-log.md`) — this project's existing standing rule, not a new one introduced by this plan.
7. Changes are committed to git as a single, reviewable increment before the next step begins.

## 10. Explicit non-goals for this roadmap

Per the request that produced this document: **no code, APIs, React components, backend services, or database migrations are created here.** This roadmap and its step documents are planning artifacts only. Each step document's own "Future Improvements" section lists ideas deliberately deferred *past* that step — this section instead lists things deferred past the *entire* roadmap:

- Multi-tenant / multi-organization support (this plan assumes one enterprise instance).
- Support for AI providers beyond an initial provider-agnostic abstraction (Step 5 builds the abstraction; wiring up more than one concrete provider is a Step 5 "Future Improvement," not required for M1–M6).
- Mobile app / native client for the Executive Dashboard.
- Fully autonomous healing with no human approval gate (explicitly against §12's own design — "Automatic healing is allowed only above configurable confidence thresholds. Otherwise the recommendation is routed for human review").
