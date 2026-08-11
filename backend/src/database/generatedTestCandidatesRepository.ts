import type { GeneratedCandidateReviewStatus, GeneratedTestCandidate } from "@enterprise-testing-portal/shared";
import { db } from "./db.js";

interface GeneratedTestCandidateRow {
  id: string;
  autonomous_run_id: string;
  title: string;
  module: string | null;
  candidate_code: string;
  target_file_hint: string | null;
  grounded_in: string;
  review_status: string;
  reviewer_notes: string | null;
  created_at: string;
}

function rowToCandidate(row: GeneratedTestCandidateRow): GeneratedTestCandidate {
  return {
    id: row.id,
    autonomousRunId: row.autonomous_run_id,
    title: row.title,
    module: row.module,
    candidateCode: row.candidate_code,
    targetFileHint: row.target_file_hint,
    groundedIn: JSON.parse(row.grounded_in) as string[],
    reviewStatus: row.review_status as GeneratedCandidateReviewStatus,
    reviewerNotes: row.reviewer_notes,
    createdAt: row.created_at,
  };
}

export function insertCandidate(candidate: GeneratedTestCandidate): void {
  db.prepare(
    `INSERT INTO generated_test_candidates
     (id, autonomous_run_id, title, module, candidate_code, target_file_hint, grounded_in, review_status, reviewer_notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    candidate.id,
    candidate.autonomousRunId,
    candidate.title,
    candidate.module,
    candidate.candidateCode,
    candidate.targetFileHint,
    JSON.stringify(candidate.groundedIn),
    candidate.reviewStatus,
    candidate.reviewerNotes,
    candidate.createdAt,
  );
}

export function getCandidate(id: string): GeneratedTestCandidate | undefined {
  const row = db.prepare(`SELECT * FROM generated_test_candidates WHERE id = ?`).get(id) as unknown as
    | GeneratedTestCandidateRow
    | undefined;
  return row ? rowToCandidate(row) : undefined;
}

export function listByRun(autonomousRunId: string): GeneratedTestCandidate[] {
  const rows = db
    .prepare(`SELECT * FROM generated_test_candidates WHERE autonomous_run_id = ? ORDER BY created_at`)
    .all(autonomousRunId) as unknown as GeneratedTestCandidateRow[];
  return rows.map(rowToCandidate);
}

export function updateReview(id: string, reviewStatus: GeneratedCandidateReviewStatus, reviewerNotes: string | null): void {
  db.prepare(`UPDATE generated_test_candidates SET review_status = ?, reviewer_notes = ? WHERE id = ?`).run(
    reviewStatus,
    reviewerNotes,
    id,
  );
}
