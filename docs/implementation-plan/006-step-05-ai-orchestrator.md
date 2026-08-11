# Step 5 — AI Orchestrator

> **First step in this roadmap that makes a real LLM call.** Everything before this is deterministic. Everything after this depends on what's built here.

> **Status: complete except one verification gap (2026-07-31).** Built with the real `@anthropic-ai/sdk`; every field/parameter used was verified against the installed SDK's own type definitions. No `ANTHROPIC_API_KEY` was available during this build — the no-key failure path is verified live end-to-end (clean `503`, logged, backend stays healthy), but **the live Claude API round-trip itself is unverified**, pending a real key. See `plans/KNOWN_ISSUES.md` and `plans/COMPLETED_TASKS.md`.

---

# Goal

Build the AI Orchestration Layer (§9 of the architecture proposal): a provider-agnostic way for the backend to talk to an LLM, build well-grounded prompts from Step 4's knowledge base, and give every subsequent specialized agent (Bug Analyzer, Workflow Discovery, Test Planner, Healing Agent) a common, consistent foundation instead of each one reinventing prompt construction and provider calls.

---

# Objectives

- A single `AI Service` abstraction the rest of the backend calls, so no other code talks to a specific LLM provider's SDK directly.
- An `Agent Manager` that knows what specialized agents exist (added incrementally in Steps 6–9) and routes requests to them.
- A `Prompt Builder` that assembles prompts from structured inputs (task + retrieved knowledge + execution context) rather than ad hoc string concatenation scattered across the codebase.
- A `Context Builder` that decides *what* knowledge (from Step 4) and *what* execution history (from Step 2) is relevant to include for a given request, within token/size limits.
- A `Memory` component for short-term conversational/session context where an agent interaction spans multiple turns (not a general chat history — scoped to what a single agent task needs).
- This layer has **no opinion on what any specific agent does** — that's Steps 6–9. This step only builds the infrastructure they'll all sit on.

---

# Features

- Provider abstraction (`AIProvider` interface) with a single concrete implementation to start — per the proposal's own framing (§8: "Runtime AI communicates with Claude API, OpenAI, Gemini, or future enterprise models"), the specific provider is a configuration choice, not an architectural one. Build the interface to support swapping later; wiring up more than one concrete provider is a Future Improvement, not required here.
- Structured prompt templates per agent type (a template registry, not inline strings in business logic).
- Context assembly with an explicit size budget (e.g., "top N most relevant knowledge entries for this module/category, most recent M execution results") — never "dump everything and hope."
- Request/response logging for every AI call (input prompt, output, token usage, latency, cost estimate) — this is the seed of Step 10's "AI decision logging" requirement (§16), built here rather than bolted on later, since retrofitting audit logging onto AI calls that already exist is much more error-prone than having it from the first call.
- Configurable timeouts and a clear failure mode: **an AI Service failure must never take down the deterministic Execution Service** (§7's separation, enforced technically here — a failed AI call surfaces as a degraded/unavailable state to whatever agent needed it, not an exception that propagates into unrelated request handling).

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/ai/` (**new**) | `aiService.ts`, `agentManager.ts`, `promptBuilder.ts`, `contextBuilder.ts`, `memory.ts`, `providers/` (`AIProvider.ts` interface + one concrete implementation), `templates/` (prompt templates, one per agent type as they're added), `types.ts` |
| `backend/src/ai/README.md` (**new**) | Explains the folder-ownership convention from `001-project-roadmap.md` §3 — this is infrastructure, not where individual agents' business logic lives |

---

# APIs

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/ai/health` | Verify the configured provider is reachable and credentials are valid (operational check, not a business feature) |
| GET | `/api/ai/logs?agentType=&from=&to=` | Retrieve AI call logs for audit/debugging (foundation for Step 10's audit trail) |

No agent-specific endpoints are added in this step — those arrive with each agent in Steps 6–9, built on top of `aiService`/`agentManager`.

---

# Database changes

- `ai_call_logs`: `id`, `agent_type`, `prompt` (or a reference to it, if prompts are large enough to warrant separate storage), `response`, `token_usage` (JSON), `latency_ms`, `estimated_cost`, `status` (success/failure/timeout), `created_at`.
- `ai_provider_config`: provider name, model identifier, and non-secret configuration. **API keys/secrets are never stored in the database** — they come from environment configuration (`LIMS_TESTING_PROJECT_PATH`'s sibling: an `AI_PROVIDER_API_KEY`-style env var), consistent with how this portal already handles configuration (`backend/src/config/env.ts`).

---

# UI changes

- Optional: a minimal "AI Service status" indicator (reachable/not, using `GET /api/ai/health`) somewhere in the portal shell — useful once agents depend on this layer, so a failure is visible instead of silently degrading every downstream feature at once.

---

# Backend changes

- New `backend/src/ai/` module (see Folder changes).
- `backend/src/config/env.ts` gains AI provider configuration (API key, model identifier, timeout, max tokens) — additive, no changes to existing config fields.
- No changes to `agents/`, `repository-analysis/`, or `knowledge/` — this step depends on `knowledge/` (Step 4) for context but doesn't modify it.

---

# Sequence Diagram

```
Specialized Agent (Step 6+)
   │  "analyze this, here's the task + relevant ids"
   ▼
agentManager.ts
   │
   ▼
contextBuilder.ts ──▶ queries knowledge/ (Step 4) + execution history (Step 2) ──▶ bounded context set
   │
   ▼
promptBuilder.ts ──▶ template + task + context ──▶ final prompt
   │
   ▼
aiService.ts ──▶ providers/<Provider>.ts ──▶ external LLM API
   │
   ▼
response ──▶ logged (ai_call_logs) ──▶ returned to calling agent
```

---

# Data Flow

1. A specialized agent (starting in Step 6) calls `agentManager.dispatch(agentType, task)`.
2. `agentManager` resolves the right prompt template and hands off to `contextBuilder`, which queries Step 4's knowledge API and Step 2's execution history for what's relevant to `task`.
3. `promptBuilder` combines template + task + bounded context into the final prompt.
4. `aiService` sends it to the configured provider, with a timeout.
5. The response (or failure) is logged in full (`ai_call_logs`) before being returned to the calling agent.
6. The calling agent (Step 6+) is responsible for interpreting the response — this layer returns raw model output, it doesn't parse/validate agent-specific output shapes.

---

# Dependencies

- Step 4 (Knowledge Base) — `contextBuilder` needs something real to query.
- Step 2 (Execution Engine) — for execution-history context (e.g., "this test has failed 3 times this week").
- An external AI provider account/API key, provisioned before this step can be tested end-to-end (not something this plan provisions — an operational prerequisite).

---

# Acceptance Criteria

- [ ] `aiService` successfully completes a round-trip call to the configured provider with a trivial test prompt.
- [ ] Every call (success or failure) produces exactly one `ai_call_logs` row.
- [ ] `contextBuilder` demonstrably bounds context size (test with a knowledge base large enough that "include everything" would exceed a reasonable prompt size, confirm it doesn't).
- [ ] A simulated provider failure (e.g., invalid API key) surfaces as a handled error to the caller, not an unhandled exception, and does not affect the Execution Service's ability to run tests concurrently.
- [ ] `GET /api/ai/logs` returns accurate, filterable log data.

---

# Testing Checklist

- [ ] `POST /api/ai/health` against valid credentials → success.
- [ ] `POST /api/ai/health` against deliberately invalid credentials → clean failure response, not a crash.
- [ ] Trigger a call with a known task + confirm the assembled prompt (inspectable via the log) actually contains the expected knowledge entries — proves `contextBuilder` is pulling real, relevant data, not empty/placeholder context.
- [ ] Trigger a call, then immediately trigger a real Playwright run (Step 2) concurrently; confirm both complete independently (proves the "AI failure can't take down execution" isolation).
- [ ] Cost/token usage fields are populated and roughly sane (not zero/null) for a successful call.

---

# Risks

- **Cost.** Every call is billed by the provider. Logging token usage/estimated cost from day one (built into this step, not deferred) is what makes runaway cost visible early rather than discovered on an invoice.
- **Latency.** LLM calls are slow relative to the rest of this system (seconds, not milliseconds). Every consumer of `aiService` (Steps 6–9) needs to design around that — async/streamed UX, not a blocking request the user stares at.
- **Prompt injection via ingested content.** Step 4's knowledge base includes content ultimately sourced from the application under test and its documentation — mostly trusted (it's this team's own repo), but `promptBuilder` should still treat ingested content as data, not instructions, the same discipline used anywhere untrusted-ish text flows into a prompt.
- **Vendor lock-in risk if the abstraction is skipped.** The entire point of `AIProvider` as an interface (not a direct SDK call scattered through agent code) is to keep this risk contained — don't let Step 6+ agents call a provider SDK directly "just this once."

---

# Future Improvements

- Multiple concrete provider implementations with automatic failover or per-agent-type provider selection (e.g., a cheaper/faster model for high-volume Bug Analysis, a stronger model for Test Planning).
- Prompt-template versioning with the ability to A/B compare template revisions' output quality.
- Streaming responses into the UI for long-running agent tasks (deferred until an agent with a long enough response time makes this worth building — likely Step 8's Test Planner).
