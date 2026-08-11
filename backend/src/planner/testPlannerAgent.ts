import { randomUUID } from "node:crypto";
import { dispatch } from "../ai/agentManager.js";
import { getLatestSnapshot } from "../database/repositorySnapshotsRepository.js";
import * as repo from "../database/testPlansRepository.js";
import { overlapCount, significantWords } from "../utils/wordOverlap.js";
import type { ProposedScenario, ReviewStatus, ScenarioCategory, TestPlan, TestPlanWithScenarios } from "./types.js";

export class TestPlannerError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

const VALID_CATEGORIES: ScenarioCategory[] = [
  "Functional",
  "Boundary",
  "Negative",
  "Security",
  "Accessibility",
  "Performance",
];
const VALID_PRIORITIES: ProposedScenario["priority"][] = ["high", "medium", "low"];

interface RawScenario {
  title: string;
  category: ScenarioCategory;
  steps: string[];
  expectedResult: string;
  priority: ProposedScenario["priority"];
  groundedIn: string[];
}

function parseAiScenarios(text: string): RawScenario[] | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) return null;

    const scenarios: RawScenario[] = [];
    for (const item of parsed as unknown[]) {
      if (typeof item !== "object" || item === null) continue;
      const obj = item as Record<string, unknown>;
      if (typeof obj.title !== "string" || typeof obj.expectedResult !== "string") continue;

      const category = VALID_CATEGORIES.includes(obj.category as ScenarioCategory)
        ? (obj.category as ScenarioCategory)
        : "Functional";
      const priority = VALID_PRIORITIES.includes(obj.priority as ProposedScenario["priority"])
        ? (obj.priority as ProposedScenario["priority"])
        : "medium";
      const steps = Array.isArray(obj.steps) ? obj.steps.filter((s): s is string => typeof s === "string") : [];
      const groundedIn = Array.isArray(obj.groundedIn)
        ? obj.groundedIn.filter((g): g is string => typeof g === "string")
        : [];

      scenarios.push({ title: obj.title, category, steps, expectedResult: obj.expectedResult, priority, groundedIn });
    }
    return scenarios;
  } catch {
    return null;
  }
}

const MIN_TITLE_OVERLAP = 3;

/**
 * Same calibration lesson as Step 6's known-defect matcher: require several
 * real overlapping words against the SHORT, specific existing-test title,
 * not a loose fraction of a longer text. See plans/DECISIONS.md.
 */
export function findDuplicateTestId(scenarioTitle: string, module: string): string | null {
  const snapshot = getLatestSnapshot();
  if (!snapshot) return null;

  const scenarioWords = significantWords(scenarioTitle, { stripIds: true });
  if (scenarioWords.size === 0) return null;

  let best: { testId: string; score: number } | null = null;
  for (const testCase of snapshot.testCases) {
    if (testCase.module !== module) continue;
    const caseWords = significantWords(testCase.title, { stripIds: true });
    if (caseWords.size === 0) continue;

    const overlap = overlapCount(scenarioWords, caseWords);
    if (overlap < MIN_TITLE_OVERLAP) continue;

    const score = overlap / caseWords.size;
    if (!best || score > best.score) {
      best = { testId: testCase.testId ?? testCase.title, score };
    }
  }
  return best?.testId ?? null;
}

/**
 * A test plan has no meaningful partial value without the LLM — unlike Step
 * 6/7, there is nothing deterministic to fall back to, so an AI failure
 * here is a real error, not a degraded-but-useful result.
 */
export async function generatePlan(goal: string, module: string): Promise<TestPlanWithScenarios> {
  if (!goal.trim()) throw new TestPlannerError("goal is required.", 400);
  if (!module.trim()) throw new TestPlannerError("module is required.", 400);

  const aiResult = await dispatch({ agentType: "test-planning", task: goal, module });

  if (aiResult.status !== "success") {
    throw new TestPlannerError(
      `AI call completed with status "${aiResult.status}"${aiResult.errorMessage ? `: ${aiResult.errorMessage}` : "."}`,
      502,
    );
  }

  const rawScenarios = parseAiScenarios(aiResult.text);
  if (!rawScenarios || rawScenarios.length === 0) {
    throw new TestPlannerError("AI response could not be parsed into any valid scenarios.", 502);
  }

  const planId = randomUUID();
  const now = new Date().toISOString();
  const plan: TestPlan = { id: planId, goal, module, status: "proposed", createdAt: now };
  repo.insertPlan(plan);

  const scenarios: ProposedScenario[] = rawScenarios.map((raw) => ({
    id: randomUUID(),
    testPlanId: planId,
    title: raw.title,
    category: raw.category,
    steps: raw.steps,
    expectedResult: raw.expectedResult,
    priority: raw.priority,
    groundedIn: raw.groundedIn,
    duplicatesExistingTestId: findDuplicateTestId(raw.title, module),
    reviewStatus: "pending",
    reviewerNotes: null,
  }));
  repo.insertScenarios(scenarios);

  return { ...plan, scenarios };
}

export function getPlan(id: string): TestPlanWithScenarios | undefined {
  const plan = repo.getPlan(id);
  if (!plan) return undefined;
  return { ...plan, scenarios: repo.getScenariosForPlan(id) };
}

export function reviewScenario(
  planId: string,
  scenarioId: string,
  reviewStatus: ReviewStatus,
  reviewerNotes: string | null,
): ProposedScenario {
  const scenario = repo.getScenario(scenarioId);
  if (!scenario || scenario.testPlanId !== planId) {
    throw new TestPlannerError(`Unknown scenario "${scenarioId}" for plan "${planId}".`, 404);
  }
  repo.updateScenarioReview(scenarioId, reviewStatus, reviewerNotes);
  return { ...scenario, reviewStatus, reviewerNotes };
}
