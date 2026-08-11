# ai/

Infrastructure the specialized agents (Step 6 onward) sit on — this layer has no opinion on what any specific agent does.

- `providers/AIProvider.ts` — provider-agnostic interface; `providers/AnthropicProvider.ts` — the Claude API implementation (`@anthropic-ai/sdk`, model from `AI_MODEL`/`ANTHROPIC_API_KEY`, adaptive thinking, server-side refusal fallback).
- `aiService.ts` — calls the configured provider, logs every call (success, refusal, or failure) to `ai_call_logs`, and converts provider errors into a typed `AIServiceError` so a provider outage never crashes the deterministic execution path (`agents/`).
- `contextBuilder.ts` — pulls bounded, relevant knowledge (Step 4) and recent execution history (Step 2) for a given module/category.
- `promptBuilder.ts` — assembles system/user prompts from a `PromptTemplate` + `PromptContext`, not string concatenation.
- `templates/` — one `PromptTemplate` per agent type; only `health-check` exists so far, added to as agents ship in Step 6+.
- `memory.ts` — short-term, in-memory, per-session conversational history for multi-turn agent interactions. Not persisted.
- `agentManager.ts` — `dispatch({ agentType, task, module?, category? })`, the entry point a specialized agent calls: template → context → prompt → `aiService`.

API: `POST /api/ai/health` (exercises the full `dispatch` pipeline with a trivial task, so it's a real pipeline smoke test, not just a ping) and `GET /api/ai/logs?agentType=&from=&to=`.

No `ai_provider_config` table: with a single provider/model configured entirely via environment variables, there's nothing non-secret left to store at runtime — see `plans/DECISIONS.md`.
