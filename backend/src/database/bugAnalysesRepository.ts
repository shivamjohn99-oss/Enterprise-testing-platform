import type { BugAnalysis } from "../bug-analysis/types.js";
import { db } from "./db.js";

interface BugAnalysisRow {
  id: string;
  test_run_id: string;
  test_case_id: string | null;
  probable_root_cause: string;
  severity: string;
  matches_known_defect_id: string | null;
  confidence: number;
  evidence_used: string;
  recommendation: string;
  created_at: string;
}

function rowToAnalysis(row: BugAnalysisRow): BugAnalysis {
  return {
    id: row.id,
    testRunId: row.test_run_id,
    testCaseId: row.test_case_id,
    probableRootCause: row.probable_root_cause,
    severity: row.severity as BugAnalysis["severity"],
    matchesKnownDefectId: row.matches_known_defect_id,
    confidence: row.confidence,
    evidenceUsed: JSON.parse(row.evidence_used) as string[],
    recommendation: row.recommendation,
    createdAt: row.created_at,
  };
}

export function insertBugAnalysis(analysis: BugAnalysis): void {
  db.prepare(
    `INSERT INTO bug_analyses
     (id, test_run_id, test_case_id, probable_root_cause, severity, matches_known_defect_id, confidence, evidence_used, recommendation, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    analysis.id,
    analysis.testRunId,
    analysis.testCaseId,
    analysis.probableRootCause,
    analysis.severity,
    analysis.matchesKnownDefectId,
    analysis.confidence,
    JSON.stringify(analysis.evidenceUsed),
    analysis.recommendation,
    analysis.createdAt,
  );
}

export function getAnalysesForRun(testRunId: string): BugAnalysis[] {
  const rows = db
    .prepare(`SELECT * FROM bug_analyses WHERE test_run_id = ? ORDER BY created_at ASC`)
    .all(testRunId) as unknown as BugAnalysisRow[];
  return rows.map(rowToAnalysis);
}
