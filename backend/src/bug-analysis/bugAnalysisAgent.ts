import { randomUUID } from "node:crypto";
import * as testRunsRepository from "../database/testRunsRepository.js";
import { getAnalysesForRun, insertBugAnalysis } from "../database/bugAnalysesRepository.js";
import {
  getFailedTests,
  looksLikeStaleAuthPattern,
  parseRunLog,
  type ParsedTestResult,
} from "../agents/runLogParser.js";
import { matchKnownDefect } from "./knownDefectMatcher.js";
import { dispatch } from "../ai/agentManager.js";
import type { BugAnalysis, BugSeverity } from "./types.js";

export class BugAnalysisError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

interface ParsedAiBugAnalysis {
  probableRootCause: string;
  severity: BugSeverity;
  confidence: number;
  recommendation: string;
}

const VALID_SEVERITIES: BugSeverity[] = ["critical", "high", "medium", "low"];

function parseAiBugAnalysis(text: string): ParsedAiBugAnalysis | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.probableRootCause !== "string" || typeof obj.recommendation !== "string") return null;

    const severity = VALID_SEVERITIES.includes(obj.severity as BugSeverity)
      ? (obj.severity as BugSeverity)
      : "unknown";
    const confidence = typeof obj.confidence === "number" ? obj.confidence : 0;

    return { probableRootCause: obj.probableRootCause, severity, confidence, recommendation: obj.recommendation };
  } catch {
    return null;
  }
}

function evidenceTextFor(result: ParsedTestResult): string {
  return [result.title, result.errorMessage, result.errorLocator].filter(Boolean).join("\n");
}

async function analyzeOne(
  testRunId: string,
  moduleId: string,
  result: ParsedTestResult,
  isStaleAuthPattern: boolean,
): Promise<BugAnalysis> {
  const now = new Date().toISOString();
  const evidenceUsed = [result.title, result.errorMessage ?? "", result.errorLocator ?? ""].filter(Boolean);

  if (isStaleAuthPattern) {
    const analysis: BugAnalysis = {
      id: randomUUID(),
      testRunId,
      testCaseId: result.testId,
      probableRootCause:
        "This failure is part of a uniform, wide-spanning failure pattern across unrelated locators in this run — the signature of a stale LIMSTESTING auth session (auth/.auth-state.json), not an independent app defect.",
      severity: "unknown",
      matchesKnownDefectId: null,
      confidence: 0.9,
      evidenceUsed,
      recommendation:
        "Regenerate the session via LIMSTESTING's scripts/auth/generate-auth-state.js and re-run before investigating individual failures in this run.",
      createdAt: now,
    };
    insertBugAnalysis(analysis);
    return analysis;
  }

  const knownMatch = matchKnownDefect(evidenceTextFor(result), moduleId);
  if (knownMatch) {
    const analysis: BugAnalysis = {
      id: randomUUID(),
      testRunId,
      testCaseId: result.testId,
      probableRootCause: `Matches already-documented defect: ${knownMatch.entry.title}`,
      severity: "unknown",
      matchesKnownDefectId: knownMatch.entry.id,
      confidence: knownMatch.score,
      evidenceUsed,
      recommendation: `Cross-reference "${knownMatch.entry.title}" (already documented, category=defect) before treating this as a new finding.`,
      createdAt: now,
    };
    insertBugAnalysis(analysis);
    return analysis;
  }

  // dispatch() throws (never resolves with a failure status) when the AI
  // provider itself can't be reached (e.g. no API key) — an AI outage must
  // never fail this whole request, only degrade this one analysis to a
  // clearly-labeled "unavailable" result. See ai/aiService.ts.
  let aiFailureMessage: string | null = null;
  let parsed: ParsedAiBugAnalysis | null = null;
  try {
    const aiResult = await dispatch({
      agentType: "bug-analysis",
      task: JSON.stringify({
        testTitle: result.title,
        errorMessage: result.errorMessage,
        errorLocator: result.errorLocator,
      }),
      module: moduleId,
      category: "defect",
    });
    if (aiResult.status === "success") {
      parsed = parseAiBugAnalysis(aiResult.text);
      if (!parsed) aiFailureMessage = "AI response could not be parsed as structured JSON.";
    } else {
      aiFailureMessage = `AI call completed with status "${aiResult.status}"${aiResult.errorMessage ? `: ${aiResult.errorMessage}` : "."}`;
    }
  } catch (err) {
    aiFailureMessage = err instanceof Error ? err.message : "Unknown AI orchestrator error.";
  }

  const analysis: BugAnalysis = {
    id: randomUUID(),
    testRunId,
    testCaseId: result.testId,
    probableRootCause: parsed?.probableRootCause ?? `AI analysis unavailable: ${aiFailureMessage ?? "unknown reason"}`,
    severity: parsed?.severity ?? "unknown",
    matchesKnownDefectId: null,
    confidence: parsed?.confidence ?? 0,
    evidenceUsed,
    recommendation: parsed?.recommendation ?? "Manual investigation required — AI analysis unavailable or unparseable.",
    createdAt: now,
  };
  insertBugAnalysis(analysis);
  return analysis;
}

export async function analyzeRun(testRunId: string): Promise<BugAnalysis[]> {
  const run = testRunsRepository.getRun(testRunId);
  if (!run) throw new BugAnalysisError(`Unknown test run: ${testRunId}`, 404);
  if (run.status === "running" || run.status === "queued") {
    throw new BugAnalysisError("Cannot analyze a run that hasn't finished yet.", 409);
  }

  const log = testRunsRepository.getRunLog(testRunId);
  const allResults = parseRunLog(log);
  const failed = getFailedTests(log);
  if (failed.length === 0) {
    throw new BugAnalysisError("This run has no failures to analyze.", 400);
  }

  const isStaleAuthPattern = looksLikeStaleAuthPattern(allResults);
  const moduleId = run.request.moduleId;

  const analyses: BugAnalysis[] = [];
  for (const result of failed) {
    analyses.push(await analyzeOne(testRunId, moduleId, result, isStaleAuthPattern));
  }
  return analyses;
}

export function getAnalyses(testRunId: string): BugAnalysis[] {
  return getAnalysesForRun(testRunId);
}
