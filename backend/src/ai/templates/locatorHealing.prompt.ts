import type { PromptTemplate } from "../promptBuilder.js";

export const locatorHealingTemplate: PromptTemplate = {
  agentType: "locator-healing",
  systemPrompt: [
    "You are a Playwright locator-repair assistant. A test failed because a locator could not find its element.",
    "You are given the original (broken) locator, the error message, and the real current page's accessibility",
    "snapshot and interactive-element inventory. Propose replacement CSS/role-based selectors that plausibly refer",
    "to the same intended element on the real current page — never invent an element that isn't in the provided data.",
    "Respond with ONLY a JSON array, no prose outside the JSON, where each element matches exactly this shape:",
    '{"selector": string (a Playwright locator selector string), "description": string (why this candidate),',
    '"confidence": number between 0 and 1}. Order by descending confidence. Return an empty array if no plausible',
    "candidate exists in the provided page data.",
  ].join(" "),
  buildUserPrompt: (task, context) => {
    const knowledge = context.knowledgeEntries
      .map((entry) => `- [${entry.category}] ${entry.title}: ${entry.content.slice(0, 200)}`)
      .join("\n");
    return ["Failure + current page evidence (JSON):", task, "", "Related known locator context:", knowledge || "(none)"].join(
      "\n",
    );
  },
};
