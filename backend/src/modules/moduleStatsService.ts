import { join } from "node:path";
import type { ModuleStats, ModuleStatsResponse } from "@enterprise-testing-portal/shared";
import { config } from "../config/env.js";
import { listModuleDefinitions, type ModuleDefinition } from "./moduleDefinitions.js";
import { resolveSpecFilesForSlugs } from "./workflowFileResolver.js";
import { parseSpecFile } from "../repository-analysis/specParser.js";
import { loadModuleCatalogue } from "../repository-analysis/catalogueParser.js";
import * as testRunsRepository from "../database/testRunsRepository.js";

function computeModuleStats(module: ModuleDefinition, limsTestingPath: string): ModuleStats {
  const specFiles = resolveSpecFilesForSlugs(limsTestingPath, module.workflowSlugs);
  const discoveredTests = specFiles.flatMap((relativePath) =>
    parseSpecFile(join(limsTestingPath, relativePath), module.id),
  );
  const discoveredTestIds = new Set(
    discoveredTests.map((test) => test.testId).filter((id): id is string => Boolean(id)),
  );

  const catalogue = module.catalogueDir ? loadModuleCatalogue(limsTestingPath, module.catalogueDir) : null;

  let functionalTests: number;
  let smokeTests: number;
  let regressionTests: number;
  let bothCount: number;
  let automationReady: number;
  let coveragePct: number | null;

  if (catalogue) {
    functionalTests = catalogue.testCases.length;
    smokeTests = catalogue.testCases.filter((tc) => tc.smoke).length;
    regressionTests = catalogue.testCases.filter((tc) => tc.regression).length;
    bothCount = catalogue.testCases.filter((tc) => tc.smoke && tc.regression).length;
    automationReady = catalogue.testCases.filter((tc) => discoveredTestIds.has(tc.testCaseId)).length;
    coveragePct = functionalTests > 0 ? Math.round((automationReady / functionalTests) * 100) : null;
  } else {
    // No structured Enterprise Test Catalogue for this module — fall back to
    // what's discoverable from the specs alone. Every discovered test is
    // "functional" by nature, and by definition already automated (it
    // exists), so automationReady === functionalTests here — this is an
    // honest reflection of not having a broader planned-case catalogue to
    // measure against, not a fabricated 100% coverage claim (coveragePct
    // stays null).
    functionalTests = discoveredTests.length;
    smokeTests = discoveredTests.filter((t) => t.tags.includes("smoke")).length;
    regressionTests = discoveredTests.filter((t) => t.tags.includes("regression")).length;
    bothCount = discoveredTests.filter((t) => t.tags.includes("smoke") && t.tags.includes("regression")).length;
    automationReady = discoveredTests.length;
    coveragePct = null;
  }

  const latestRun = testRunsRepository.getLatestRunForModule(module.id);

  return {
    id: module.id,
    name: module.name,
    totalWorkflows: module.workflowSlugs.length,
    functionalTests,
    smokeTests,
    regressionTests,
    bothCount,
    automationReady,
    coveragePct,
    lastExecution: latestRun
      ? {
          runId: latestRun.id,
          status: latestRun.status,
          startedAt: latestRun.startedAt,
          finishedAt: latestRun.finishedAt,
        }
      : undefined,
    passFailSummary:
      latestRun?.totalTests !== undefined
        ? {
            total: latestRun.totalTests,
            passed: latestRun.passedCount ?? 0,
            failed: latestRun.failedCount ?? 0,
          }
        : undefined,
    allureReportPath: latestRun?.allureReportPath,
    excelReportPath: latestRun?.excelReportPath,
  };
}

export function getAllModuleStats(): ModuleStatsResponse {
  if (!config.limsTestingProjectPath) {
    throw new Error("LIMS_TESTING_PROJECT_PATH is not configured on the backend.");
  }
  const limsTestingPath = config.limsTestingProjectPath;
  const modules: ModuleStats[] = listModuleDefinitions().map((module) =>
    computeModuleStats(module, limsTestingPath),
  );

  const overall = testRunsRepository.getOverallExecutionSummary();
  const coveragePcts = modules
    .map((m) => m.coveragePct)
    .filter((pct): pct is number => pct !== null);
  overall.automationCoveragePct =
    coveragePcts.length > 0
      ? Math.round(coveragePcts.reduce((sum, pct) => sum + pct, 0) / coveragePcts.length)
      : null;

  return { modules, overall };
}
