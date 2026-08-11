import type { ModuleStats } from "@enterprise-testing-portal/shared";

/**
 * How many test cases a given Functional/Smoke/Regression selection will
 * actually execute for a module — mirrors the backend's own suite-selection
 * logic (agents/playwrightRunner.service.ts::buildArgs): Functional is the
 * superset (no filtering), otherwise Smoke/Regression union via
 * inclusion-exclusion using bothCount, since simply adding smokeTests +
 * regressionTests double-counts cases tagged with both.
 */
export function computeSelectedTestCount(moduleStats: ModuleStats, testTypes: string[]): number {
  if (testTypes.includes("Functional")) return moduleStats.functionalTests;

  const smoke = testTypes.includes("Smoke");
  const regression = testTypes.includes("Regression");
  let total = 0;
  if (smoke) total += moduleStats.smokeTests;
  if (regression) total += moduleStats.regressionTests;
  if (smoke && regression) total -= moduleStats.bothCount;
  return total;
}

export function computePercentage(count: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((count / total) * 100);
}
