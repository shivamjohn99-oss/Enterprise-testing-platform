import { randomUUID } from "node:crypto";
import * as testRunsRepository from "../database/testRunsRepository.js";
import * as repo from "../database/healingReportsRepository.js";
import { getLatestSnapshot } from "../database/repositorySnapshotsRepository.js";
import { parseRunLog } from "../agents/runLogParser.js";
import { classifyFailure } from "./locatorFailureClassifier.js";
import { DomExplorerSession, DomExplorerError } from "./domExplorer.js";
import { bestCandidate, normalizeCandidates } from "./confidenceScorer.js";
import { retryWithCandidate } from "./retryRunner.js";
import { getConfidenceThreshold } from "./healingConfig.js";
import { dispatch } from "../ai/agentManager.js";
import { config } from "../config/env.js";
import type { CandidateLocator, HealingReport } from "./types.js";

export class HealingError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

function extractSelectorValue(errorLocator: string | null): string | null {
  if (!errorLocator) return null;
  const match = /\(['"`]([^'"`]*)['"`]/.exec(errorLocator);
  return match?.[1] ?? null;
}

function resolveTarget(module: string, errorLocator: string | null): { file: string | null; name: string | null } {
  const selectorValue = extractSelectorValue(errorLocator);
  if (!selectorValue) return { file: null, name: null };

  const snapshot = getLatestSnapshot();
  const pageObject = snapshot?.pageObjects.find((page) => page.module === module);
  const locator = pageObject?.locators.find((entry) => entry.selectorValue === selectorValue);
  if (!pageObject || !locator) return { file: null, name: null };
  return { file: pageObject.filePath, name: locator.name };
}

/**
 * Every stage's input/output is persisted as it happens (not just the final
 * recommendation) — a rejected or low-confidence report is still fully
 * auditable, per the doc's Data Flow requirement.
 */
export async function attemptHeal(testRunId: string, testCaseId: string): Promise<HealingReport> {
  const run = testRunsRepository.getRun(testRunId);
  if (!run) throw new HealingError(`Unknown test run: ${testRunId}`, 404);

  const log = testRunsRepository.getRunLog(testRunId);
  const allResults = parseRunLog(log);
  const target = allResults.find((result) => (result.testId ?? result.title) === testCaseId);
  if (!target) throw new HealingError(`Unknown test case "${testCaseId}" in run "${testRunId}".`, 404);
  if (target.status !== "failed") {
    throw new HealingError(`Test case "${testCaseId}" did not fail in this run — nothing to heal.`, 400);
  }

  const id = randomUUID();
  const now = new Date().toISOString();
  const threshold = getConfidenceThreshold();
  const classification = classifyFailure(allResults, target);
  const moduleId = run.request.moduleId;

  if (classification !== "locator-failure") {
    const report: HealingReport = {
      id,
      testRunId,
      testCaseId,
      originalLocator: target.errorLocator,
      targetFile: null,
      targetLocatorName: null,
      candidateLocators: [],
      classification,
      retryAttempted: false,
      retryResult: null,
      confidenceThresholdUsed: threshold,
      approvalStatus: "pending",
      approvedBy: null,
      appliedAt: null,
      createdAt: now,
    };
    repo.insertReport(report);
    return report;
  }

  const { file: targetFile, name: targetLocatorName } = resolveTarget(moduleId, target.errorLocator);

  const snapshot = getLatestSnapshot();
  const pageObject = snapshot?.pageObjects.find((page) => page.module === moduleId);
  const entryUrl = pageObject?.entryUrl;

  let candidates: CandidateLocator[] = [];
  let session: DomExplorerSession | null = null;
  try {
    session = await DomExplorerSession.open();
    const capture = entryUrl
      ? await session.capture(`${config.limsTestingBaseUrl}${entryUrl}`)
      : await session.capture();

    const aiResult = await dispatch({
      agentType: "locator-healing",
      task: JSON.stringify({
        originalLocator: target.errorLocator,
        errorMessage: target.errorMessage,
        pageAriaSnapshot: capture.ariaSnapshot.slice(0, 4000),
        interactiveElements: capture.interactiveElements.slice(0, 60),
      }),
      module: moduleId,
      category: "locator",
    });

    if (aiResult.status === "success") {
      const parsed: unknown = JSON.parse(aiResult.text);
      candidates = normalizeCandidates(parsed);
    }
  } catch {
    // AI/DOM-capture failure (e.g. no API key) still produces a complete,
    // retrievable report with zero candidates rather than throwing — an AI
    // outage must never prevent an audit trail. See plans/DECISIONS.md.
  } finally {
    if (session) await session.close();
  }

  const top = bestCandidate(candidates);
  let retryAttempted = false;
  let retryResult: string | null = null;

  if (top && top.confidence >= threshold) {
    let retrySession: DomExplorerSession | null = null;
    try {
      retrySession = await DomExplorerSession.open();
      if (entryUrl) await retrySession.capture(`${config.limsTestingBaseUrl}${entryUrl}`);
      const outcome = await retryWithCandidate(retrySession, top);
      retryAttempted = outcome.attempted;
      retryResult = outcome.result;
    } catch (err) {
      retryAttempted = true;
      retryResult = `Retry could not run: ${err instanceof Error ? err.message : "unknown error"}`;
    } finally {
      if (retrySession) await retrySession.close();
    }
  }

  const report: HealingReport = {
    id,
    testRunId,
    testCaseId,
    originalLocator: target.errorLocator,
    targetFile,
    targetLocatorName,
    candidateLocators: candidates,
    classification,
    retryAttempted,
    retryResult,
    confidenceThresholdUsed: threshold,
    approvalStatus: "pending",
    approvedBy: null,
    appliedAt: null,
    createdAt: now,
  };
  repo.insertReport(report);
  return report;
}

export function getReport(id: string): HealingReport | undefined {
  return repo.getReport(id);
}

export function listPendingReports(): HealingReport[] {
  return repo.listByStatus("pending");
}

export function approveReport(id: string, approvedBy: string | null): HealingReport {
  const report = repo.getReport(id);
  if (!report) throw new HealingError(`Unknown healing report: ${id}`, 404);
  if (report.approvalStatus !== "pending") {
    throw new HealingError(`Report is already "${report.approvalStatus}" — only a pending report can be approved.`, 409);
  }
  repo.updateApproval(id, "approved", approvedBy);
  return { ...report, approvalStatus: "approved", approvedBy };
}

export function rejectReport(id: string): HealingReport {
  const report = repo.getReport(id);
  if (!report) throw new HealingError(`Unknown healing report: ${id}`, 404);
  if (report.approvalStatus !== "pending") {
    throw new HealingError(`Report is already "${report.approvalStatus}" — only a pending report can be rejected.`, 409);
  }
  repo.updateApproval(id, "rejected", null);
  return { ...report, approvalStatus: "rejected" };
}

export { DomExplorerError };
