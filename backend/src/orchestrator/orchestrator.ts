import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import type {
  AutonomousCatalogueMatch,
  AutonomousRun,
  AutonomousRunRequest,
  AutonomousRunStatus,
  AutonomousStageEvent,
  AutonomousStageId,
  TestRun,
  TestRunRequest,
} from "@enterprise-testing-portal/shared";
import { config } from "../config/env.js";
import * as repo from "../database/autonomousRunsRepository.js";
import { getModuleDefinition, listModuleDefinitions } from "../modules/moduleDefinitions.js";
import { getLatestSnapshot } from "../database/repositorySnapshotsRepository.js";
import { overlapCount, significantWords } from "../utils/wordOverlap.js";
import { generatePlan, TestPlannerError } from "../planner/testPlannerAgent.js";
import { generateCandidates, TestGeneratorError } from "../agents-autonomous/testGeneratorAgent.js";
import { exploreApplication } from "../agents-autonomous/explorerAgent.js";
import {
  getRun as getExecutionRun,
  getRunEmitter,
  RunnerError,
  startRun as startExecutionRun,
} from "../agents/playwrightRunner.service.js";
import { analyzeRun, BugAnalysisError } from "../bug-analysis/bugAnalysisAgent.js";
import { attemptHeal } from "../healing/healingAgent.js";
import { AIServiceError } from "../ai/aiService.js";

export class OrchestratorError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

/**
 * Same "in-memory pub-sub, never a source of truth" discipline as
 * agents/playwrightRunner.service.ts's activeEmitters — every stage/done
 * event is also persisted via the repository before being emitted, so a
 * client that reconnects mid-run can always recover full state from
 * GET /api/autonomous/runs/:id instead of relying on having been listening.
 */
const activeEmitters = new Map<string, EventEmitter>();

function emitterFor(id: string): EventEmitter {
  let emitter = activeEmitters.get(id);
  if (!emitter) {
    emitter = new EventEmitter();
    activeEmitters.set(id, emitter);
  }
  return emitter;
}

function appendStage(id: string, stage: AutonomousStageId, status: AutonomousStageEvent["status"], message: string): void {
  const event: AutonomousStageEvent = { stage, status, message, timestamp: new Date().toISOString() };
  repo.appendStage(id, event);
  emitterFor(id).emit("stage", event);
}

function finalizeRun(id: string, status: AutonomousRunStatus, errorMessage: string | undefined): void {
  const finishedAt = new Date().toISOString();
  repo.updateRunFinished(id, status, finishedAt, errorMessage ?? null);
  appendStage(id, "reporting", "completed", "Result assembled.");
  const finalRun = repo.getRun(id);
  if (finalRun) emitterFor(id).emit("done", finalRun);
  activeEmitters.delete(id);
}

/**
 * Deliberately simple, deterministic matching — no AI, no crawling. Compares
 * the instruction's words against each registered module's name (see
 * modules/moduleDefinitions.ts, the same registry Mode 1 uses). Returns null
 * rather than guessing when nothing scores a real overlap; a null moduleId
 * is a normal, handled outcome downstream, not an error.
 */
function identifyModule(instruction: string): string | null {
  const instructionWords = significantWords(instruction);
  let best: { moduleId: string; score: number } | null = null;
  for (const moduleDef of listModuleDefinitions()) {
    const nameWords = significantWords(moduleDef.name);
    const overlap = overlapCount(instructionWords, nameWords);
    if (overlap < 1) continue;
    if (!best || overlap > best.score) best = { moduleId: moduleDef.id, score: overlap };
  }
  return best?.moduleId ?? null;
}

function deriveUnidentifiedModuleLabel(url: string): string {
  try {
    return `unidentified:${new URL(url).hostname}`;
  } catch {
    return "unidentified";
  }
}

const MIN_CATALOGUE_OVERLAP = 2;

/** Reuses the exact same catalogue snapshot Mode 1's dashboard and Step 8's duplicate-check already read from — see repository-analysis/. */
function checkCatalogue(moduleId: string | null, instruction: string): AutonomousCatalogueMatch {
  if (!moduleId) return { found: false, moduleId: null, matchedTestCaseIds: [] };

  const snapshot = getLatestSnapshot();
  if (!snapshot) return { found: false, moduleId, matchedTestCaseIds: [] };

  const instructionWords = significantWords(instruction, { stripIds: true });
  const matches = snapshot.testCases
    .filter((testCase) => testCase.module === moduleId)
    .map((testCase) => ({
      testCase,
      overlap: overlapCount(instructionWords, significantWords(testCase.title, { stripIds: true })),
    }))
    .filter((entry) => entry.overlap >= MIN_CATALOGUE_OVERLAP)
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, 10)
    .map((entry) => entry.testCase.testId ?? entry.testCase.title);

  return { found: matches.length > 0, moduleId, matchedTestCaseIds: matches };
}

function waitForExecutionRun(runId: string): Promise<TestRun> {
  return new Promise((resolve) => {
    const current = getExecutionRun(runId);
    if (current && current.status !== "running") {
      resolve(current);
      return;
    }
    const emitter = getRunEmitter(runId);
    if (!emitter) {
      // Defensive fallback — the only way a run reaches "running" is via
      // startRun() in this same process, so this should not happen.
      resolve(current ?? ({ id: runId, status: "error" } as TestRun));
      return;
    }
    emitter.once("done", (finished: TestRun) => resolve(finished));
  });
}

/**
 * Branch A of the decision flow: suitable existing automation was found,
 * so nothing AI-driven runs — this executes through the exact same engine
 * and TestRunRequest shape Mode 1 uses (agents/playwrightRunner.service.ts),
 * unmodified. Also reuses the existing Bug Analysis and Healing agents,
 * which already degrade gracefully without an API key on their own.
 */
async function runExecutionBranch(id: string, moduleId: string, request: AutonomousRunRequest): Promise<void> {
  const moduleDef = getModuleDefinition(moduleId);
  if (!moduleDef) {
    appendStage(id, "executing", "error", `Module "${moduleId}" is no longer registered.`);
    appendStage(id, "analyzing_failures", "skipped", "Skipped — execution did not run.");
    appendStage(id, "healing", "skipped", "Skipped — execution did not run.");
    finalizeRun(id, "error", `Module "${moduleId}" is no longer registered.`);
    return;
  }

  const executionRequest: TestRunRequest = {
    productId: moduleDef.productId,
    moduleId,
    testTypes: ["Functional"],
    reportTypes: ["Allure"],
    browser: request.browser,
    environment: request.environment,
    executionMode: "Headless",
    workers: "Auto",
    retries: 0,
  };

  let executionRun: TestRun;
  try {
    const started = startExecutionRun(executionRequest);
    repo.updateExecutionRunId(id, started.id);
    appendStage(
      id,
      "executing",
      "started",
      `Running existing automation for "${moduleDef.name}" via the shared execution engine.`,
    );
    executionRun = await waitForExecutionRun(started.id);
  } catch (err) {
    if (err instanceof RunnerError && err.statusCode === 409) {
      appendStage(
        id,
        "executing",
        "blocked",
        "The execution engine is busy with another run. Mode 2 shares the same single-run execution slot as " +
          "Mode 1 in this phase — try this autonomous run again once the other one completes.",
      );
    } else {
      const message = err instanceof Error ? err.message : "Unknown execution error.";
      appendStage(id, "executing", "error", `Execution failed to start: ${message}`);
    }
    appendStage(id, "analyzing_failures", "skipped", "Skipped — execution did not run.");
    appendStage(id, "healing", "skipped", "Skipped — execution did not run.");
    finalizeRun(id, "error", "Execution could not run — see the executing stage for details.");
    return;
  }

  appendStage(
    id,
    "executing",
    "completed",
    `Execution finished: ${executionRun.status} (${executionRun.passedCount ?? 0} passed, ` +
      `${executionRun.failedCount ?? 0} failed, ${executionRun.skippedCount ?? 0} skipped).`,
  );

  const failedCount = executionRun.failedCount ?? 0;
  if (failedCount === 0) {
    appendStage(id, "analyzing_failures", "skipped", "No failures to analyze.");
    appendStage(id, "healing", "skipped", "No failures to heal.");
    finalizeRun(id, "completed", undefined);
    return;
  }

  try {
    const analyses = await analyzeRun(executionRun.id);
    repo.updateBugAnalysisIds(id, analyses.map((a) => a.id));
    const aiUnavailableCount = analyses.filter((a) => a.probableRootCause.startsWith("AI analysis unavailable")).length;
    appendStage(
      id,
      "analyzing_failures",
      "completed",
      aiUnavailableCount > 0
        ? `Analyzed ${analyses.length} failure(s) — ${aiUnavailableCount} used free-tier detection only (AI not configured).`
        : `Analyzed ${analyses.length} failure(s).`,
    );

    const healingIds: string[] = [];
    for (const analysis of analyses) {
      if (!analysis.testCaseId) continue;
      try {
        const report = await attemptHeal(executionRun.id, analysis.testCaseId);
        if (report.classification === "locator-failure") healingIds.push(report.id);
      } catch {
        // A single failed heal attempt must not abort the rest of the run —
        // matches healingAgent's own "never crash" discipline.
      }
    }
    repo.updateHealingReportIds(id, healingIds);
    appendStage(
      id,
      "healing",
      healingIds.length > 0 ? "completed" : "skipped",
      healingIds.length > 0
        ? `${healingIds.length} locator-failure healing report(s) generated — pending human review, nothing auto-applied.`
        : "No locator failures detected among this run's failures.",
    );
  } catch (err) {
    const message = err instanceof BugAnalysisError || err instanceof Error ? err.message : "Unknown analysis error.";
    appendStage(id, "analyzing_failures", "error", `Bug analysis failed: ${message}`);
    appendStage(id, "healing", "skipped", "Skipped — analysis did not complete.");
  }

  finalizeRun(id, "completed", undefined);
}

/**
 * Branch B of the decision flow: no suitable existing automation. Runs
 * Test Planner → Explorer (stub) → Test Generator, then stops — generated
 * candidates are saved pending review and are NOT executed in this phase
 * (docs/implementation-plan/autonomous-testing-mode.md, decision 4).
 */
async function runDiscoveryBranch(id: string, moduleId: string | null, request: AutonomousRunRequest): Promise<void> {
  const planningModule = moduleId ?? deriveUnidentifiedModuleLabel(request.url);

  let planId: string;
  try {
    const plan = await generatePlan(request.instruction, planningModule);
    planId = plan.id;
    repo.updateTestPlanId(id, planId);
    appendStage(id, "planning", "completed", `Test plan created with ${plan.scenarios.length} proposed scenario(s).`);
  } catch (err) {
    if (err instanceof AIServiceError) {
      appendStage(id, "planning", "blocked", `Blocked — ${err.message}`);
      appendStage(id, "exploring", "skipped", "Skipped — planning did not complete.");
      appendStage(id, "generating", "skipped", "Skipped — planning did not complete.");
      appendStage(id, "validating", "skipped", "Skipped — no candidates were generated.");
      appendStage(id, "executing", "skipped", "Skipped — no existing or generated tests are available to run.");
      appendStage(id, "analyzing_failures", "skipped", "Skipped — nothing was executed.");
      appendStage(id, "healing", "skipped", "Skipped — nothing was executed.");
      finalizeRun(id, "blocked_no_ai_key", err.message);
      return;
    }
    const message = err instanceof TestPlannerError || err instanceof Error ? err.message : "Unknown planning error.";
    appendStage(id, "planning", "error", `Test planning failed: ${message}`);
    appendStage(id, "exploring", "skipped", "Skipped — planning did not complete.");
    appendStage(id, "generating", "skipped", "Skipped — planning did not complete.");
    appendStage(id, "validating", "skipped", "Skipped — no candidates were generated.");
    appendStage(id, "executing", "skipped", "Skipped — no existing or generated tests are available to run.");
    appendStage(id, "analyzing_failures", "skipped", "Skipped — nothing was executed.");
    appendStage(id, "healing", "skipped", "Skipped — nothing was executed.");
    finalizeRun(id, "error", `Test planning failed: ${message}`);
    return;
  }

  const explorerResult = await exploreApplication({ url: request.url, instruction: request.instruction });
  appendStage(id, "exploring", explorerResult.status, explorerResult.message);

  try {
    const candidates = await generateCandidates({
      autonomousRunId: id,
      testPlanId: planId,
      module: planningModule,
      instruction: request.instruction,
    });
    appendStage(
      id,
      "generating",
      "completed",
      candidates.length > 0
        ? `Generated ${candidates.length} candidate test(s), saved as pending review — not executed.`
        : "No candidate tests were generated.",
    );
  } catch (err) {
    if (err instanceof AIServiceError) {
      appendStage(id, "generating", "blocked", `Blocked — ${err.message}`);
    } else {
      const message = err instanceof TestGeneratorError || err instanceof Error ? err.message : "Unknown generation error.";
      appendStage(id, "generating", "error", `Test generation failed: ${message}`);
    }
  }

  appendStage(id, "validating", "skipped", "Validation of generated candidates is deferred to human review in this phase.");
  appendStage(
    id,
    "executing",
    "skipped",
    "Generated tests are not automatically executed in this phase — review and approve candidates first.",
  );
  appendStage(id, "analyzing_failures", "skipped", "Skipped — nothing was executed.");
  appendStage(id, "healing", "skipped", "Skipped — nothing was executed.");
  finalizeRun(id, "completed", undefined);
}

async function runOrchestration(id: string): Promise<void> {
  const run = repo.getRun(id);
  if (!run) return;
  const { request, aiAvailable } = run;

  const moduleId = identifyModule(request.instruction);
  repo.updateModuleId(id, moduleId);
  appendStage(
    id,
    "identifying_application",
    "completed",
    moduleId
      ? `Identified module: ${getModuleDefinition(moduleId)?.name ?? moduleId}.`
      : "Could not confidently identify a known module from the instruction — proceeding without one.",
  );

  const catalogueMatch = checkCatalogue(moduleId, request.instruction);
  repo.updateCatalogueMatch(id, catalogueMatch);
  appendStage(
    id,
    "checking_catalogue",
    "completed",
    catalogueMatch.found
      ? `Found ${catalogueMatch.matchedTestCaseIds.length} existing test case(s) matching this instruction.`
      : "No suitable existing automation found for this instruction.",
  );

  if (catalogueMatch.found && moduleId) {
    for (const stage of ["planning", "exploring", "generating", "validating"] as const) {
      appendStage(id, stage, "skipped", "Not needed — suitable existing automation was found.");
    }
    await runExecutionBranch(id, moduleId, request);
    return;
  }

  if (!aiAvailable) {
    appendStage(id, "planning", "blocked", "Blocked — ANTHROPIC_API_KEY is not configured. Test planning requires AI.");
    appendStage(id, "exploring", "skipped", "Skipped — planning did not run.");
    appendStage(id, "generating", "blocked", "Blocked — ANTHROPIC_API_KEY is not configured. Test generation requires AI.");
    appendStage(id, "validating", "skipped", "Skipped — no candidates were generated.");
    appendStage(id, "executing", "skipped", "Skipped — no existing or generated tests are available to run.");
    appendStage(id, "analyzing_failures", "skipped", "Skipped — nothing was executed.");
    appendStage(id, "healing", "skipped", "Skipped — nothing was executed.");
    finalizeRun(
      id,
      "blocked_no_ai_key",
      "AI is not configured — planning and test generation could not run. Configure ANTHROPIC_API_KEY to enable Mode 2's full flow.",
    );
    return;
  }

  await runDiscoveryBranch(id, moduleId, request);
}

export function startAutonomousRun(request: AutonomousRunRequest): AutonomousRun {
  if (!request.url?.trim()) throw new OrchestratorError("url is required.", 400);
  if (!request.instruction?.trim()) throw new OrchestratorError("instruction is required.", 400);
  if (!request.environment?.trim()) throw new OrchestratorError("environment is required.", 400);
  if (!request.browser?.trim()) throw new OrchestratorError("browser is required.", 400);

  try {
    // eslint-disable-next-line no-new
    new URL(request.url);
  } catch {
    throw new OrchestratorError("url must be a valid, absolute URL (e.g. https://example.com/app).", 400);
  }

  const id = randomUUID();
  const startedAt = new Date().toISOString();
  const aiAvailable = Boolean(config.ai.apiKey);

  const run: AutonomousRun = {
    id,
    request,
    status: "running",
    stages: [],
    aiAvailable,
    moduleId: null,
    catalogueMatch: null,
    testPlanId: null,
    generatedCandidates: [],
    executionRunId: null,
    bugAnalysisIds: [],
    healingReportIds: [],
    startedAt,
  };
  repo.insertRun(run);
  appendStage(id, "request_received", "completed", "Autonomous testing request received.");

  void runOrchestration(id).catch((err) => {
    const message = err instanceof Error ? err.message : "Unknown orchestrator error.";
    finalizeRun(id, "error", message);
  });

  return repo.getRun(id) ?? run;
}

export function getAutonomousRun(id: string): AutonomousRun | undefined {
  return repo.getRun(id);
}

export function listAutonomousRuns(limit: number, offset: number): { items: AutonomousRun[]; total: number } {
  return repo.listRuns(limit, offset);
}

export function getAutonomousRunEmitter(id: string): EventEmitter | undefined {
  return activeEmitters.get(id);
}
