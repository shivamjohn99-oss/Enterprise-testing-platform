import type { HealingApprovalStatus, HealingReport } from "../healing/types.js";
import { db } from "./db.js";

interface HealingReportRow {
  id: string;
  test_run_id: string;
  test_case_id: string;
  original_locator: string | null;
  target_file: string | null;
  target_locator_name: string | null;
  candidate_locators: string;
  classification: string;
  retry_attempted: number;
  retry_result: string | null;
  confidence_threshold_used: number;
  approval_status: string;
  approved_by: string | null;
  applied_at: string | null;
  created_at: string;
}

function rowToReport(row: HealingReportRow): HealingReport {
  return {
    id: row.id,
    testRunId: row.test_run_id,
    testCaseId: row.test_case_id,
    originalLocator: row.original_locator,
    targetFile: row.target_file,
    targetLocatorName: row.target_locator_name,
    candidateLocators: JSON.parse(row.candidate_locators) as HealingReport["candidateLocators"],
    classification: row.classification as HealingReport["classification"],
    retryAttempted: Boolean(row.retry_attempted),
    retryResult: row.retry_result,
    confidenceThresholdUsed: row.confidence_threshold_used,
    approvalStatus: row.approval_status as HealingApprovalStatus,
    approvedBy: row.approved_by,
    appliedAt: row.applied_at,
    createdAt: row.created_at,
  };
}

export function insertReport(report: HealingReport): void {
  db.prepare(
    `INSERT INTO healing_reports
     (id, test_run_id, test_case_id, original_locator, target_file, target_locator_name, candidate_locators, classification, retry_attempted, retry_result, confidence_threshold_used, approval_status, approved_by, applied_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    report.id,
    report.testRunId,
    report.testCaseId,
    report.originalLocator,
    report.targetFile,
    report.targetLocatorName,
    JSON.stringify(report.candidateLocators),
    report.classification,
    report.retryAttempted ? 1 : 0,
    report.retryResult,
    report.confidenceThresholdUsed,
    report.approvalStatus,
    report.approvedBy,
    report.appliedAt,
    report.createdAt,
  );
}

export function getReport(id: string): HealingReport | undefined {
  const row = db.prepare(`SELECT * FROM healing_reports WHERE id = ?`).get(id) as unknown as
    | HealingReportRow
    | undefined;
  return row ? rowToReport(row) : undefined;
}

export function listByStatus(status: HealingApprovalStatus): HealingReport[] {
  const rows = db
    .prepare(`SELECT * FROM healing_reports WHERE approval_status = ? ORDER BY created_at DESC`)
    .all(status) as unknown as HealingReportRow[];
  return rows.map(rowToReport);
}

export function updateApproval(id: string, approvalStatus: HealingApprovalStatus, approvedBy: string | null): void {
  db.prepare(`UPDATE healing_reports SET approval_status = ?, approved_by = ? WHERE id = ?`).run(
    approvalStatus,
    approvedBy,
    id,
  );
}

export function updateApplied(id: string, appliedAt: string): void {
  db.prepare(`UPDATE healing_reports SET approval_status = 'applied', applied_at = ? WHERE id = ?`).run(
    appliedAt,
    id,
  );
}
