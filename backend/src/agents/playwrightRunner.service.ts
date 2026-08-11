import { spawn, type ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { userInfo } from "node:os";
import type { TestRun, TestRunRequest, TestRunStatus } from "@enterprise-testing-portal/shared";
import { config } from "../config/env.js";
import * as testRunsRepository from "../database/testRunsRepository.js";
import { getModuleDefinition } from "../modules/moduleDefinitions.js";
import { resolveSpecFilesForSlugs } from "../modules/workflowFileResolver.js";
import { loadModuleCatalogue } from "../repository-analysis/catalogueParser.js";
import { parsePlaywrightJsonResults, summarizeResults } from "../services/reporting/playwrightResultsParser.js";
import { generateAllureReport } from "../services/reporting/allureService.js";
import { generateExcelReport, type CatalogueLookupEntry } from "../services/reporting/excelService.js";

const BROWSER_PROJECT_MAP: Record<string, string> = {
  Chrome: "chromium",
};

export class RunnerError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

/**
 * Only in-flight runs need a live pub-sub channel. Once a run finishes (or
 * the process restarts), its data lives entirely in the database — see
 * testRunsRepository.ts. Never used as a source of truth for run state.
 */
const activeEmitters = new Map<string, EventEmitter>();
/** The spawned child process for each in-flight run — needed so stopRun() can kill it. Never used as a source of truth for run state, same rule as activeEmitters. */
const activeProcesses = new Map<string, ChildProcess>();
let activeRunId: string | null = null;

/**
 * On Windows, `spawn(..., { shell: true })` (see startRun()) makes `child`
 * the cmd.exe shell wrapping npx, not the real playwright process — a plain
 * child.kill() only kills that shell and leaves the actual test run (and any
 * browser it opened) orphaned. `taskkill /t` kills the whole process tree
 * rooted at that PID instead. Non-Windows platforms don't have this problem
 * since spawn() there runs npx directly.
 */
function killProcessTree(child: ChildProcess): void {
  if (process.platform === "win32" && child.pid) {
    spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"]);
  } else {
    child.kill("SIGTERM");
  }
}

/** Module → real, on-disk spec file paths, resolved from the module registry (modules/moduleDefinitions.ts) — never a hardcoded per-module string. */
function resolveModuleSpecFiles(moduleId: string): string[] {
  const moduleDef = getModuleDefinition(moduleId);
  if (!moduleDef) throw new RunnerError(`Unknown module: ${moduleId}`, 400);
  if (!config.limsTestingProjectPath) {
    throw new RunnerError("LIMS_TESTING_PROJECT_PATH is not configured on the backend.", 500);
  }
  const specFiles = resolveSpecFilesForSlugs(config.limsTestingProjectPath, moduleDef.workflowSlugs);
  if (specFiles.length === 0) {
    throw new RunnerError(`No spec files found on disk for module: ${moduleId}`, 400);
  }
  return specFiles;
}

/**
 * Functional (present alone or combined with others) is the superset — no
 * --grep, run everything in the module's spec files. Otherwise Smoke/
 * Regression combine into one --grep pattern (Playwright's --grep accepts a
 * regex, so "@smoke" and "@regression" both selected becomes one combined
 * OR pattern rather than two separate invocations).
 *
 * Execution Mode/Workers/Retries (2026-08-02): Playwright is headless by
 * default, so --headed is only appended for "Headed"; --workers is omitted
 * entirely for "Auto" (Playwright's own default worker-count heuristic),
 * otherwise passed through as-is since the option list is already a fixed,
 * validated set (see testConfig.service.ts) and never raw user text.
 */
function buildArgs(request: TestRunRequest, specFiles: string[], project: string): string[] {
  const args = ["playwright", "test", ...specFiles, `--project=${project}`];

  if (!request.testTypes.includes("Functional")) {
    const tags: string[] = [];
    if (request.testTypes.includes("Smoke")) tags.push("@smoke");
    if (request.testTypes.includes("Regression")) tags.push("@regression");
    if (tags.length > 0) args.push(`--grep=${tags.join("|")}`);
  }

  if (request.executionMode === "Headed") args.push("--headed");
  if (request.workers !== "Auto") args.push(`--workers=${request.workers}`);
  args.push(`--retries=${request.retries}`);

  return args;
}

function jsonResultsPath(runId: string): string {
  return resolve("data", "playwright-results", `${runId}.json`);
}

function excelOutputPath(runId: string): string {
  return resolve("data", "reports", "excel", `${runId}.xlsx`);
}

/** Builds a Map<testCaseId, {workflow, smoke, regression}> from the module's Enterprise Test Catalogue, if it has one — empty Map otherwise (Excel rows just fall back to "Functional"/blank workflow, not an error). */
function buildCatalogueLookup(moduleId: string): Map<string, CatalogueLookupEntry> {
  const moduleDef = getModuleDefinition(moduleId);
  if (!moduleDef?.catalogueDir || !config.limsTestingProjectPath) return new Map();
  const catalogue = loadModuleCatalogue(config.limsTestingProjectPath, moduleDef.catalogueDir);
  if (!catalogue) return new Map();
  return new Map(
    catalogue.testCases.map((tc) => [
      tc.testCaseId,
      { workflow: tc.workflow, smoke: tc.smoke, regression: tc.regression },
    ]),
  );
}

/**
 * Runs after the Playwright process exits: parses structured JSON results
 * (if the reporter produced any — a crashed/misconfigured run may not),
 * stores per-test rows, updates pass/fail counts, and generates whichever
 * reports were requested. Emits progress as ordinary log lines on the same
 * emitter/DB log the live run used, so the SSE stream shows this happening
 * rather than going quiet after the process exits.
 */
async function finalizeReporting(
  id: string,
  request: TestRunRequest,
  emitter: EventEmitter,
  appendLine: (line: string) => void,
): Promise<void> {
  const outputPath = jsonResultsPath(id);
  if (!existsSync(outputPath)) {
    appendLine("[reporting] No structured JSON results found — skipping per-test result capture and report generation.");
    return;
  }

  let results;
  try {
    results = parsePlaywrightJsonResults(outputPath);
  } catch (err) {
    appendLine(`[reporting] Failed to parse structured results: ${(err as Error).message}`);
    return;
  }

  testRunsRepository.insertTestRunResults(id, results);
  const summary = summarizeResults(results);
  testRunsRepository.updateRunCounts(id, summary.total, summary.passed, summary.failed, summary.skipped);
  appendLine(
    `[reporting] ${summary.total} tests recorded (${summary.passed} passed, ${summary.failed} failed, ${summary.skipped} skipped).`,
  );

  const moduleDef = getModuleDefinition(request.moduleId);

  if (request.reportTypes.includes("Allure") && config.limsTestingProjectPath) {
    appendLine("[reporting] Generating Allure report...");
    const allureResult = await generateAllureReport(
      config.limsTestingProjectPath,
      id,
      request.browser,
      request.environment,
    );
    if (allureResult.success) {
      const reportUrl = `/reports/allure/${id}/index.html`;
      testRunsRepository.updateRunReportPaths(id, { allureReportPath: reportUrl });
      appendLine(`[reporting] Allure report ready: ${reportUrl}`);
    } else {
      appendLine(`[reporting] Allure report generation failed: ${allureResult.error}`);
    }
  }

  if (request.reportTypes.includes("Excel")) {
    appendLine("[reporting] Generating Excel report...");
    try {
      const run = testRunsRepository.getRun(id);
      const catalogueLookup = buildCatalogueLookup(request.moduleId);
      const path = await generateExcelReport({
        moduleName: moduleDef?.name ?? request.moduleId,
        browser: request.browser,
        environment: request.environment,
        startedAt: run?.startedAt ?? new Date().toISOString(),
        results,
        catalogueLookup,
        // Populated when this same run also generated an Allure report
        // (that step runs first — see finalizeReporting above), so the
        // Excel report's link column points at the matching Allure report.
        allureReportUrl: run?.allureReportPath,
        outputPath: excelOutputPath(id),
      });
      testRunsRepository.updateRunReportPaths(id, { excelReportPath: path });
      appendLine(`[reporting] Excel report ready: ${path}`);
    } catch (err) {
      appendLine(`[reporting] Excel report generation failed: ${(err as Error).message}`);
    }
  }

  const finalRun = testRunsRepository.getRun(id);
  if (finalRun) emitter.emit("done", finalRun);
}

export function startRun(request: TestRunRequest): TestRun {
  if (activeRunId) {
    throw new RunnerError("A test run is already in progress.", 409);
  }

  const specFiles = resolveModuleSpecFiles(request.moduleId);

  const project = BROWSER_PROJECT_MAP[request.browser];
  if (!project) {
    throw new RunnerError(`Unknown browser: ${request.browser}`, 400);
  }

  if (!config.limsTestingProjectPath) {
    throw new RunnerError("LIMS_TESTING_PROJECT_PATH is not configured on the backend.", 500);
  }

  const id = randomUUID();
  const startedAt = new Date();
  const run: TestRun = {
    id,
    request,
    status: "running",
    startedAt: startedAt.toISOString(),
    // No login system exists in this portal — the OS user actually running
    // the backend process is the honest, discoverable stand-in for "who
    // triggered this run," not a fabricated identity.
    triggeredBy: userInfo().username,
  };
  testRunsRepository.insertRun(run);

  const emitter = new EventEmitter();
  activeEmitters.set(id, emitter);
  activeRunId = id;

  const args = buildArgs(request, specFiles, project);
  let child;
  try {
    child = spawn("npx", args, {
      cwd: config.limsTestingProjectPath,
      shell: process.platform === "win32",
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: jsonResultsPath(id) },
    });
  } catch (err) {
    activeRunId = null;
    activeEmitters.delete(id);
    const message = err instanceof Error ? err.message : "Unknown error";
    testRunsRepository.updateRunStatus(id, "error", new Date().toISOString(), -1);
    throw new RunnerError(`Failed to start test run: ${message}`, 500);
  }
  activeProcesses.set(id, child);

  let lineNumber = 0;
  const appendLine = (line: string) => {
    lineNumber += 1;
    testRunsRepository.appendLogLine(id, lineNumber, line);
    emitter.emit("line", line);
  };
  const appendOutput = (chunk: Buffer) => {
    const lines = chunk
      .toString()
      .split(/\r?\n/)
      .filter((line) => line.length > 0);
    for (const line of lines) appendLine(line);
  };

  child.stdout.on("data", appendOutput);
  child.stderr.on("data", appendOutput);

  child.on("close", (exitCode) => {
    // stopRun() already deleted this id from activeProcesses, finalized the
    // "cancelled" status, and emitted "done" before killing the process —
    // this close event still fires afterward (asynchronously) as a normal
    // consequence of the kill, but there's nothing left for it to do.
    if (!activeProcesses.has(id)) return;
    activeProcesses.delete(id);

    const status: TestRunStatus = exitCode === 0 ? "passed" : "failed";
    const finishedAt = new Date().toISOString();
    const resolvedExitCode = exitCode ?? -1;
    testRunsRepository.updateRunStatus(id, status, finishedAt, resolvedExitCode);

    // Reporting happens after the process has fully exited (the JSON
    // reporter only flushes its file on process exit) but before "done" is
    // emitted, so the SSE stream's final event already carries report
    // paths — the frontend never needs to poll separately for them.
    void finalizeReporting(id, request, emitter, appendLine).finally(() => {
      activeRunId = null;
      activeEmitters.delete(id);
    });
  });

  child.on("error", (err) => {
    if (!activeProcesses.has(id)) return;
    activeProcesses.delete(id);

    const message = `Failed to start test run: ${err.message}`;
    appendLine(message);
    const finishedAt = new Date().toISOString();
    testRunsRepository.updateRunStatus(id, "error", finishedAt, -1);
    activeRunId = null;
    activeEmitters.delete(id);
    const finished: TestRun = { ...run, status: "error", finishedAt, exitCode: -1 };
    emitter.emit("done", finished);
  });

  return run;
}

/**
 * Cancels an in-flight run: kills the real OS process tree (see
 * killProcessTree()), marks it "cancelled" in the DB, and emits "done" on
 * its emitter so the SSE stream (and anything else listening) closes out
 * exactly like a natural finish. No report generation runs for a cancelled
 * run — results are necessarily partial, so finalizeReporting() is
 * deliberately skipped rather than producing a misleading report.
 */
export function stopRun(id: string): TestRun {
  const run = testRunsRepository.getRun(id);
  if (!run) throw new RunnerError(`Unknown test run: ${id}`, 404);
  if (run.status !== "running") {
    throw new RunnerError(`Test run is not running (status: ${run.status}).`, 409);
  }

  const child = activeProcesses.get(id);
  const emitter = activeEmitters.get(id);
  if (!child || !emitter) {
    // A "running" row with no live process/emitter in this process means a
    // previous backend instance crashed mid-run — same edge case already
    // handled defensively in testRuns.controller.ts's streamTestRun.
    throw new RunnerError(
      "No active process found for this run in the current backend process — it may have been left running by a previous backend instance.",
      409,
    );
  }

  activeProcesses.delete(id);
  if (activeRunId === id) activeRunId = null;

  const nextLineNumber = testRunsRepository.getRunLog(id).length + 1;
  const stopMessage = "[stopped] Run cancelled by user request.";
  testRunsRepository.appendLogLine(id, nextLineNumber, stopMessage);
  emitter.emit("line", stopMessage);

  killProcessTree(child);

  const finishedAt = new Date().toISOString();
  testRunsRepository.updateRunStatus(id, "cancelled", finishedAt, -1);

  const finished = testRunsRepository.getRun(id);
  if (!finished) throw new RunnerError(`Run disappeared after cancellation: ${id}`, 500);

  emitter.emit("done", finished);
  activeEmitters.delete(id);
  return finished;
}

export function getRun(id: string): TestRun | undefined {
  return testRunsRepository.getRun(id);
}

export function getRunLog(id: string): string[] {
  return testRunsRepository.getRunLog(id);
}

/**
 * Joins the run's stored per-test rows with the module's catalogue (for
 * Module/Workflow/Smoke/Regression) and the run's own request (for
 * Browser/Environment) — nothing here is stored a second time, all of it
 * already exists in test_run_results, the module registry, or test_runs.
 */
export function getEnrichedRunResults(id: string) {
  const run = testRunsRepository.getRun(id);
  if (!run) return undefined;

  const results = testRunsRepository.getTestRunResults(id);
  const catalogueLookup = buildCatalogueLookup(run.request.moduleId);
  const moduleDef = getModuleDefinition(run.request.moduleId);

  return results.map((result) => {
    const catalogueEntry = result.testCaseId ? catalogueLookup.get(result.testCaseId) : undefined;
    return {
      ...result,
      module: moduleDef?.name ?? run.request.moduleId,
      workflow: catalogueEntry?.workflow ?? null,
      smoke: catalogueEntry?.smoke ?? false,
      regression: catalogueEntry?.regression ?? false,
      browser: run.request.browser,
      environment: run.request.environment,
      allureReportPath: run.allureReportPath,
    };
  });
}

export function getRunEmitter(id: string): EventEmitter | undefined {
  return activeEmitters.get(id);
}

export function listRuns(limit: number, offset: number): { items: TestRun[]; total: number } {
  return testRunsRepository.listRuns(limit, offset);
}
