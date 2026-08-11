import { TestPlannerError, getPlan } from "./testPlannerAgent.js";
import type { ProposedScenario, ScenarioCategory } from "./types.js";

const CATEGORY_ORDER: ScenarioCategory[] = [
  "Functional",
  "Boundary",
  "Negative",
  "Security",
  "Accessibility",
  "Performance",
];

function renderScenario(scenario: ProposedScenario): string {
  const lines = [
    `### ${scenario.title}`,
    "",
    `**Priority**: ${scenario.priority}`,
    "",
    "**Steps**:",
    ...scenario.steps.map((step) => `1. ${step}`),
    "",
    `**Expected result**: ${scenario.expectedResult}`,
    "",
    `**Grounded in**: ${scenario.groundedIn.length > 0 ? scenario.groundedIn.join(", ") : "(none provided)"}`,
    "",
  ];
  return lines.join("\n");
}

/**
 * Approval-gated by construction: only `reviewStatus === "approved"`
 * scenarios are ever included — an unapproved scenario can never appear
 * here, enforced here rather than trusted to the caller.
 */
export function exportPlan(planId: string): string {
  const plan = getPlan(planId);
  if (!plan) throw new TestPlannerError(`Unknown test plan: ${planId}`, 404);

  const approved = plan.scenarios.filter((scenario) => scenario.reviewStatus === "approved");

  const header = [
    `# Test Design — ${plan.module}`,
    "",
    `Goal: ${plan.goal}`,
    "",
    `Generated from portal test plan \`${plan.id}\`. Categorization follows LIMSTESTING's own test-design/ convention` +
      " (Functional/Boundary/Negative/Security/Accessibility/Performance).",
    "",
    "---",
    "",
  ].join("\n");

  if (approved.length === 0) {
    return `${header}No scenarios have been approved yet — nothing to export.\n`;
  }

  const sections = CATEGORY_ORDER.map((category) => {
    const items = approved.filter((scenario) => scenario.category === category);
    if (items.length === 0) return null;
    return [`## ${category}`, "", ...items.map(renderScenario)].join("\n");
  }).filter((section): section is string => section !== null);

  return header + sections.join("\n---\n\n");
}
