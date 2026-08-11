import { retrieveKnowledge } from "../knowledge/retrieval/knowledgeRetriever.js";
import { listRuns } from "../agents/playwrightRunner.service.js";
import type { PromptContext } from "./promptBuilder.js";

const MAX_KNOWLEDGE_ENTRIES = 10;
const MAX_EXECUTION_SUMMARIES = 5;

export interface ContextRequest {
  module?: string;
  category?: string;
}

/** Bounds what goes into a prompt: at most MAX_KNOWLEDGE_ENTRIES knowledge entries and MAX_EXECUTION_SUMMARIES run summaries. */
export function buildContext(request: ContextRequest): PromptContext {
  const knowledgeEntries = retrieveKnowledge({
    module: request.module,
    category: request.category,
  }).slice(0, MAX_KNOWLEDGE_ENTRIES);

  const { items } = listRuns(MAX_EXECUTION_SUMMARIES, 0);
  const executionSummaries = items
    .filter((run) => !request.module || run.request.moduleId === request.module)
    .map((run) => `${run.request.moduleId} — ${run.status} (${run.startedAt})`);

  return { knowledgeEntries, executionSummaries };
}
