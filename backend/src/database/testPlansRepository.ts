import type { ProposedScenario, ReviewStatus, ScenarioCategory, TestPlan } from "../planner/types.js";
import { db } from "./db.js";

interface TestPlanRow {
  id: string;
  goal: string;
  module: string;
  status: string;
  created_at: string;
}

interface ProposedScenarioRow {
  id: string;
  test_plan_id: string;
  title: string;
  category: string;
  steps: string;
  expected_result: string;
  priority: string;
  grounded_in: string;
  duplicates_existing_test_id: string | null;
  review_status: string;
  reviewer_notes: string | null;
}

function rowToPlan(row: TestPlanRow): TestPlan {
  return {
    id: row.id,
    goal: row.goal,
    module: row.module,
    status: row.status as TestPlan["status"],
    createdAt: row.created_at,
  };
}

function rowToScenario(row: ProposedScenarioRow): ProposedScenario {
  return {
    id: row.id,
    testPlanId: row.test_plan_id,
    title: row.title,
    category: row.category as ScenarioCategory,
    steps: JSON.parse(row.steps) as string[],
    expectedResult: row.expected_result,
    priority: row.priority as ProposedScenario["priority"],
    groundedIn: JSON.parse(row.grounded_in) as string[],
    duplicatesExistingTestId: row.duplicates_existing_test_id,
    reviewStatus: row.review_status as ReviewStatus,
    reviewerNotes: row.reviewer_notes,
  };
}

export function insertPlan(plan: TestPlan): void {
  db.prepare(`INSERT INTO test_plans (id, goal, module, status, created_at) VALUES (?, ?, ?, ?, ?)`).run(
    plan.id,
    plan.goal,
    plan.module,
    plan.status,
    plan.createdAt,
  );
}

export function getPlan(id: string): TestPlan | undefined {
  const row = db.prepare(`SELECT * FROM test_plans WHERE id = ?`).get(id) as unknown as TestPlanRow | undefined;
  return row ? rowToPlan(row) : undefined;
}

export function insertScenarios(scenarios: ProposedScenario[]): void {
  const insert = db.prepare(
    `INSERT INTO proposed_scenarios
     (id, test_plan_id, title, category, steps, expected_result, priority, grounded_in, duplicates_existing_test_id, review_status, reviewer_notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const scenario of scenarios) {
    insert.run(
      scenario.id,
      scenario.testPlanId,
      scenario.title,
      scenario.category,
      JSON.stringify(scenario.steps),
      scenario.expectedResult,
      scenario.priority,
      JSON.stringify(scenario.groundedIn),
      scenario.duplicatesExistingTestId,
      scenario.reviewStatus,
      scenario.reviewerNotes,
    );
  }
}

export function getScenario(id: string): ProposedScenario | undefined {
  const row = db.prepare(`SELECT * FROM proposed_scenarios WHERE id = ?`).get(id) as unknown as
    | ProposedScenarioRow
    | undefined;
  return row ? rowToScenario(row) : undefined;
}

export function getScenariosForPlan(testPlanId: string): ProposedScenario[] {
  const rows = db
    .prepare(`SELECT * FROM proposed_scenarios WHERE test_plan_id = ? ORDER BY category, title`)
    .all(testPlanId) as unknown as ProposedScenarioRow[];
  return rows.map(rowToScenario);
}

export function updateScenarioReview(id: string, reviewStatus: ReviewStatus, reviewerNotes: string | null): void {
  db.prepare(`UPDATE proposed_scenarios SET review_status = ?, reviewer_notes = ? WHERE id = ?`).run(
    reviewStatus,
    reviewerNotes,
    id,
  );
}
