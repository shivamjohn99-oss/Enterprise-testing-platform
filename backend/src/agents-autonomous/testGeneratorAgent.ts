import { randomUUID } from "node:crypto";
import type { AutonomousGeneratedCandidate, GeneratedCandidateReviewStatus } from "@enterprise-testing-portal/shared";
import { dispatch } from "../ai/agentManager.js";
import * as repo from "../database/generatedTestCandidatesRepository.js";

export class TestGeneratorError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

interface GenerateCandidatesRequest {
  autonomousRunId: string;
  testPlanId: string;
  module: string;
  instruction: string;
}

interface RawCandidate {
  title: string;
  code: string;
  targetFileHint: string | null;
  groundedIn: string[];
}

function parseAiCandidates(text: string): RawCandidate[] | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) return null;

    const candidates: RawCandidate[] = [];
    for (const item of parsed as unknown[]) {
      if (typeof item !== "object" || item === null) continue;
      const obj = item as Record<string, unknown>;
      if (typeof obj.title !== "string" || typeof obj.code !== "string") continue;

      candidates.push({
        title: obj.title,
        code: obj.code,
        targetFileHint: typeof obj.targetFileHint === "string" ? obj.targetFileHint : null,
        groundedIn: Array.isArray(obj.groundedIn) ? obj.groundedIn.filter((g): g is string => typeof g === "string") : [],
      });
    }
    return candidates;
  } catch {
    return null;
  }
}

/**
 * Produces candidate Playwright test code as reviewable, pending-status
 * records only. Never writes to LIMSTESTING's disk, never executes, never
 * touches existing automation — a human must explicitly approve a candidate
 * via PATCH /api/autonomous/candidates/:id before it means anything further.
 * See docs/implementation-plan/autonomous-testing-mode.md, decision 4.
 *
 * Callers are expected to have already confirmed the AI provider is
 * configured (see orchestrator.ts) — dispatch() throws AIServiceError
 * (503) directly if not, and that's allowed to propagate here.
 */
export async function generateCandidates(
  request: GenerateCandidatesRequest,
): Promise<AutonomousGeneratedCandidate[]> {
  const aiResult = await dispatch({
    agentType: "test-generation",
    task: JSON.stringify({ instruction: request.instruction, testPlanId: request.testPlanId }),
    module: request.module,
  });

  if (aiResult.status !== "success") {
    throw new TestGeneratorError(
      `AI call completed with status "${aiResult.status}"${aiResult.errorMessage ? `: ${aiResult.errorMessage}` : "."}`,
      502,
    );
  }

  const raw = parseAiCandidates(aiResult.text);
  if (!raw) {
    throw new TestGeneratorError("AI response could not be parsed into any valid candidate tests.", 502);
  }
  if (raw.length === 0) return [];

  const now = new Date().toISOString();
  const summaries: AutonomousGeneratedCandidate[] = [];
  for (const item of raw) {
    const id = randomUUID();
    const reviewStatus: GeneratedCandidateReviewStatus = "pending";
    repo.insertCandidate({
      id,
      autonomousRunId: request.autonomousRunId,
      title: item.title,
      module: request.module,
      candidateCode: item.code,
      targetFileHint: item.targetFileHint,
      groundedIn: item.groundedIn,
      reviewStatus,
      reviewerNotes: null,
      createdAt: now,
    });
    summaries.push({ id, title: item.title, reviewStatus });
  }
  return summaries;
}

export function listCandidatesForRun(autonomousRunId: string) {
  return repo.listByRun(autonomousRunId);
}

export function getCandidate(id: string) {
  return repo.getCandidate(id);
}

export function reviewCandidate(id: string, reviewStatus: "approved" | "rejected", reviewerNotes: string | null) {
  const candidate = repo.getCandidate(id);
  if (!candidate) throw new TestGeneratorError(`Unknown generated test candidate: ${id}`, 404);
  if (candidate.reviewStatus !== "pending") {
    throw new TestGeneratorError(
      `Candidate is already "${candidate.reviewStatus}" — only a pending candidate can be reviewed.`,
      409,
    );
  }
  repo.updateReview(id, reviewStatus, reviewerNotes);
  return { ...candidate, reviewStatus, reviewerNotes };
}
