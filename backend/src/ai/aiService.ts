import { randomUUID } from "node:crypto";
import { config } from "../config/env.js";
import { AnthropicProvider } from "./providers/AnthropicProvider.js";
import type { AIProvider } from "./providers/AIProvider.js";
import { insertAiCallLog } from "../database/aiCallLogsRepository.js";
import type { AICallResult } from "./types.js";

export class AIServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

let provider: AIProvider | null = null;

function getProvider(): AIProvider {
  if (!config.ai.apiKey) {
    throw new AIServiceError("AI provider API key is not configured (ANTHROPIC_API_KEY).", 503);
  }
  if (!provider) {
    provider = new AnthropicProvider(config.ai.apiKey, config.ai.model, config.ai.timeoutMs);
  }
  return provider;
}

/** Rough visibility estimate, not a billing-accurate figure — see docs/API_DESIGN.md. */
function estimateCost(inputTokens: number, outputTokens: number, model: string): number {
  const isOpus = model.includes("opus");
  const inputRate = isOpus ? 5 : 3;
  const outputRate = isOpus ? 25 : 15;
  return (inputTokens / 1_000_000) * inputRate + (outputTokens / 1_000_000) * outputRate;
}

export interface CompletionRequest {
  agentType: string;
  systemPrompt?: string;
  userPrompt: string;
}

/**
 * Every call — success, refusal, or failure — produces exactly one
 * ai_call_logs row, and a provider failure is always converted into a typed
 * AIServiceError rather than propagating as an unhandled exception: an AI
 * Service failure must never take down the deterministic Execution Service.
 */
export async function completeWithAI(request: CompletionRequest): Promise<AICallResult> {
  const id = randomUUID();
  const startedAt = Date.now();

  try {
    const client = getProvider();
    const response = await client.complete({
      systemPrompt: request.systemPrompt,
      userPrompt: request.userPrompt,
      maxTokens: config.ai.maxTokens,
    });

    const result: AICallResult = {
      id,
      agentType: request.agentType,
      status: response.refused ? "refused" : "success",
      text: response.text,
      refusalCategory: response.refusalCategory,
      inputTokens: response.inputTokens,
      outputTokens: response.outputTokens,
      latencyMs: Date.now() - startedAt,
      estimatedCostUsd: estimateCost(response.inputTokens, response.outputTokens, response.model),
      createdAt: new Date().toISOString(),
    };

    insertAiCallLog({ ...result, prompt: request.userPrompt });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown AI service error";
    const result: AICallResult = {
      id,
      agentType: request.agentType,
      status: "failure",
      text: "",
      refusalCategory: null,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: Date.now() - startedAt,
      estimatedCostUsd: 0,
      createdAt: new Date().toISOString(),
      errorMessage: message,
    };
    insertAiCallLog({ ...result, prompt: request.userPrompt });

    if (err instanceof AIServiceError) throw err;
    throw new AIServiceError(`AI provider call failed: ${message}`, 502);
  }
}
