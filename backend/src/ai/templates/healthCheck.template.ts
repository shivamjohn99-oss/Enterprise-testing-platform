import type { PromptTemplate } from "../promptBuilder.js";

export const healthCheckTemplate: PromptTemplate = {
  agentType: "health-check",
  systemPrompt: "You are a connectivity check. Follow the user's instruction exactly and reply with nothing else.",
  buildUserPrompt: (task) => task,
};
