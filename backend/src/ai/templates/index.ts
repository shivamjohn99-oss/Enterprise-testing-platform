import type { PromptTemplate } from "../promptBuilder.js";
import { healthCheckTemplate } from "./healthCheck.template.js";
import { bugAnalysisTemplate } from "./bugAnalysis.prompt.js";
import { workflowSummaryTemplate } from "./workflowSummary.prompt.js";
import { testPlanningTemplate } from "./testPlanning.prompt.js";
import { locatorHealingTemplate } from "./locatorHealing.prompt.js";
import { testGenerationTemplate } from "./testGeneration.prompt.js";

/** One entry per agent type. */
const TEMPLATES: Record<string, PromptTemplate> = {
  "health-check": healthCheckTemplate,
  "bug-analysis": bugAnalysisTemplate,
  "workflow-summary": workflowSummaryTemplate,
  "test-planning": testPlanningTemplate,
  "locator-healing": locatorHealingTemplate,
  // Mode 2 — Autonomous Testing (docs/implementation-plan/autonomous-testing-mode.md).
  "test-generation": testGenerationTemplate,
};

export function getTemplate(agentType: string): PromptTemplate {
  const template = TEMPLATES[agentType];
  if (!template) {
    throw new Error(`No prompt template registered for agent type "${agentType}".`);
  }
  return template;
}
