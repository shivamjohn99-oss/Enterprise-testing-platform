export type ScenarioCategory =
  | "Functional"
  | "Boundary"
  | "Negative"
  | "Security"
  | "Accessibility"
  | "Performance";

export type ReviewStatus = "pending" | "approved" | "rejected" | "needs-revision";

export interface ProposedScenario {
  id: string;
  testPlanId: string;
  title: string;
  category: ScenarioCategory;
  steps: string[];
  expectedResult: string;
  priority: "high" | "medium" | "low";
  groundedIn: string[];
  duplicatesExistingTestId: string | null;
  reviewStatus: ReviewStatus;
  reviewerNotes: string | null;
}

export interface TestPlan {
  id: string;
  goal: string;
  module: string;
  status: "proposed";
  createdAt: string;
}

export interface TestPlanWithScenarios extends TestPlan {
  scenarios: ProposedScenario[];
}
