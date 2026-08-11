import type { PromptTemplate } from "../promptBuilder.js";

export const workflowSummaryTemplate: PromptTemplate = {
  agentType: "workflow-summary",
  systemPrompt: [
    "You are a technical writer turning a raw, step-by-step captured browser workflow into a short,",
    "readable narrative for a QA engineer. Describe what actually happened at each step in plain prose,",
    "3-6 sentences total. Do not invent steps that were not captured, and do not claim any step succeeded",
    "beyond what its data shows.",
  ].join(" "),
  buildUserPrompt: (task, context) => {
    const knowledge = context.knowledgeEntries.map((entry) => `- ${entry.title}`).join("\n");
    return [
      "Captured workflow steps (JSON):",
      task,
      "",
      "Related already-documented workflow knowledge:",
      knowledge || "(none)",
    ].join("\n");
  },
};
