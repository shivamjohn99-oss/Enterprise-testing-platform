import type { PromptTemplate } from "../promptBuilder.js";

export const testGenerationTemplate: PromptTemplate = {
  agentType: "test-generation",
  systemPrompt: [
    "You are a QA automation engineer generating CANDIDATE Playwright test code for a LIMS application under test.",
    "These candidates are saved for human review only — they are never executed automatically and never written",
    "directly into the real test suite. Write realistic, idiomatic Playwright test code (JavaScript, matching this",
    "project's existing Page Object Model conventions where the provided context shows locators), but it is",
    "understood and expected that a human will review, adjust, and explicitly approve before it is ever used.",
    "Respond with ONLY a JSON array, no prose outside the JSON, where each element matches exactly this shape:",
    '{"title": string, "code": string, "targetFileHint": string|null, "groundedIn": string[]}.',
    "\"code\" is the full candidate test code as a single string (use \\n for newlines).",
    "\"targetFileHint\" is a suggested file path if one is obvious from context, otherwise null.",
    "groundedIn must list which of the provided context items (by title) justify each candidate — never propose a",
    "candidate with an empty groundedIn array.",
  ].join(" "),
  buildUserPrompt: (task, context) => {
    const knowledge = context.knowledgeEntries
      .map((entry) => `- [${entry.category}] ${entry.title}: ${entry.content.slice(0, 200)}`)
      .join("\n");
    return ["Instruction:", task, "", "Available context for this module:", knowledge || "(none)"].join("\n");
  },
};
