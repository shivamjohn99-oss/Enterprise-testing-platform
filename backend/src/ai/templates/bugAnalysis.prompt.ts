import type { PromptTemplate } from "../promptBuilder.js";

export const bugAnalysisTemplate: PromptTemplate = {
  agentType: "bug-analysis",
  systemPrompt: [
    "You are a QA root-cause analysis assistant for a LIMS application under test.",
    "You are given one failing Playwright test's evidence (title, error message, locator) and",
    "known, already-documented defects/business rules for the same module.",
    "Respond with ONLY a JSON object, no prose outside the JSON, matching exactly this shape:",
    '{"probableRootCause": string, "severity": "critical"|"high"|"medium"|"low", "confidence": number between 0 and 1, "recommendation": string}',
  ].join(" "),
  buildUserPrompt: (task, context) => {
    const knowledge = context.knowledgeEntries
      .map((entry) => `- [${entry.category}] ${entry.title}: ${entry.content.slice(0, 300)}`)
      .join("\n");
    return ["Failure evidence:", task, "", "Known context for this module:", knowledge || "(none)"].join("\n");
  },
};
