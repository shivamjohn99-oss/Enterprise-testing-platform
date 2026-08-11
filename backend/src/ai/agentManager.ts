import { buildContext } from "./contextBuilder.js";
import { buildPrompt } from "./promptBuilder.js";
import { getTemplate } from "./templates/index.js";
import { completeWithAI } from "./aiService.js";
import type { AICallResult } from "./types.js";

export interface DispatchRequest {
  agentType: string;
  task: string;
  module?: string;
  category?: string;
}

/**
 * Entry point specialized agents (Step 6+) call. Routes to the agent's
 * template, assembles bounded context via contextBuilder, builds the prompt,
 * and sends it to the configured provider through aiService.
 */
export async function dispatch(request: DispatchRequest): Promise<AICallResult> {
  const template = getTemplate(request.agentType);
  const context = buildContext({ module: request.module, category: request.category });
  const { systemPrompt, userPrompt } = buildPrompt(template, request.task, context);
  return completeWithAI({ agentType: request.agentType, systemPrompt, userPrompt });
}
