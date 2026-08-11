import type { PromptTemplate } from "../promptBuilder.js";

export const testPlanningTemplate: PromptTemplate = {
  agentType: "test-planning",
  systemPrompt: [
    "You are a QA test planning assistant for a LIMS application under test.",
    "Given a testing goal and real context (locators, business rules, known defects, observed workflow) for one module,",
    "propose concrete test scenarios grounded in that real context — never generic, made-up ideas disconnected from it.",
    "Respond with ONLY a JSON array, no prose outside the JSON, where each element matches exactly this shape:",
    '{"title": string, "category": "Functional"|"Boundary"|"Negative"|"Security"|"Accessibility"|"Performance",',
    '"steps": string[], "expectedResult": string, "priority": "high"|"medium"|"low", "groundedIn": string[]}.',
    "groundedIn must list which of the provided context items (by title) justify each scenario — never propose a",
    "scenario with an empty groundedIn array.",
  ].join(" "),
  buildUserPrompt: (task, context) => {
    const knowledge = context.knowledgeEntries
      .map((entry) => `- [${entry.category}] ${entry.title}: ${entry.content.slice(0, 200)}`)
      .join("\n");
    return ["Goal:", task, "", "Available context for this module:", knowledge || "(none)"].join("\n");
  },
};
