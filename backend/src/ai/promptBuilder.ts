import type { KnowledgeEntry } from "../knowledge/types.js";

export interface PromptContext {
  knowledgeEntries: KnowledgeEntry[];
  executionSummaries: string[];
}

export interface PromptTemplate {
  agentType: string;
  systemPrompt: string;
  buildUserPrompt: (task: string, context: PromptContext) => string;
}

/** Assembles a prompt from structured inputs rather than ad hoc string concatenation. */
export function buildPrompt(
  template: PromptTemplate,
  task: string,
  context: PromptContext,
): { systemPrompt: string; userPrompt: string } {
  return {
    systemPrompt: template.systemPrompt,
    userPrompt: template.buildUserPrompt(task, context),
  };
}
