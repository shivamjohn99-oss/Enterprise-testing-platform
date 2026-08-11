import type {
  AutonomousCatalogueMatch,
  AutonomousGeneratedCandidate,
  AutonomousRun,
  AutonomousRunStatus,
  AutonomousStageEvent,
} from "@enterprise-testing-portal/shared";
import { db } from "./db.js";
import { listByRun } from "./generatedTestCandidatesRepository.js";

interface AutonomousRunRow {
  id: string;
  request: string;
  status: string;
  stages: string;
  ai_available: number;
  module_id: string | null;
  catalogue_match: string | null;
  test_plan_id: string | null;
  execution_run_id: string | null;
  bug_analysis_ids: string;
  healing_report_ids: string;
  started_at: string;
  finished_at: string | null;
  error_message: string | null;
}

function candidateSummaries(runId: string): AutonomousGeneratedCandidate[] {
  return listByRun(runId).map((c) => ({ id: c.id, title: c.title, reviewStatus: c.reviewStatus }));
}

function rowToRun(row: AutonomousRunRow): AutonomousRun {
  return {
    id: row.id,
    request: JSON.parse(row.request) as AutonomousRun["request"],
    status: row.status as AutonomousRunStatus,
    stages: JSON.parse(row.stages) as AutonomousStageEvent[],
    aiAvailable: row.ai_available === 1,
    moduleId: row.module_id,
    catalogueMatch: row.catalogue_match ? (JSON.parse(row.catalogue_match) as AutonomousCatalogueMatch) : null,
    testPlanId: row.test_plan_id,
    generatedCandidates: candidateSummaries(row.id),
    executionRunId: row.execution_run_id,
    bugAnalysisIds: JSON.parse(row.bug_analysis_ids) as string[],
    healingReportIds: JSON.parse(row.healing_report_ids) as string[],
    startedAt: row.started_at,
    finishedAt: row.finished_at ?? undefined,
    errorMessage: row.error_message ?? undefined,
  };
}

export function insertRun(run: AutonomousRun): void {
  db.prepare(
    `INSERT INTO autonomous_runs
     (id, request, status, stages, ai_available, module_id, catalogue_match, test_plan_id, execution_run_id, bug_analysis_ids, healing_report_ids, started_at, finished_at, error_message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    run.id,
    JSON.stringify(run.request),
    run.status,
    JSON.stringify(run.stages),
    run.aiAvailable ? 1 : 0,
    run.moduleId,
    run.catalogueMatch ? JSON.stringify(run.catalogueMatch) : null,
    run.testPlanId,
    run.executionRunId,
    JSON.stringify(run.bugAnalysisIds),
    JSON.stringify(run.healingReportIds),
    run.startedAt,
    run.finishedAt ?? null,
    run.errorMessage ?? null,
  );
}

export function getRun(id: string): AutonomousRun | undefined {
  const row = db.prepare(`SELECT * FROM autonomous_runs WHERE id = ?`).get(id) as unknown as
    | AutonomousRunRow
    | undefined;
  return row ? rowToRun(row) : undefined;
}

export function listRuns(limit: number, offset: number): { items: AutonomousRun[]; total: number } {
  const rows = db
    .prepare(`SELECT * FROM autonomous_runs ORDER BY started_at DESC LIMIT ? OFFSET ?`)
    .all(limit, offset) as unknown as AutonomousRunRow[];
  const { count } = db.prepare(`SELECT COUNT(*) AS count FROM autonomous_runs`).get() as unknown as {
    count: number;
  };
  return { items: rows.map(rowToRun), total: count };
}

export function appendStage(id: string, event: AutonomousStageEvent): void {
  const run = getRun(id);
  if (!run) return;
  const stages = [...run.stages, event];
  db.prepare(`UPDATE autonomous_runs SET stages = ? WHERE id = ?`).run(JSON.stringify(stages), id);
}

export function updateModuleId(id: string, moduleId: string | null): void {
  db.prepare(`UPDATE autonomous_runs SET module_id = ? WHERE id = ?`).run(moduleId, id);
}

export function updateCatalogueMatch(id: string, match: AutonomousCatalogueMatch): void {
  db.prepare(`UPDATE autonomous_runs SET catalogue_match = ? WHERE id = ?`).run(JSON.stringify(match), id);
}

export function updateTestPlanId(id: string, testPlanId: string): void {
  db.prepare(`UPDATE autonomous_runs SET test_plan_id = ? WHERE id = ?`).run(testPlanId, id);
}

export function updateExecutionRunId(id: string, executionRunId: string): void {
  db.prepare(`UPDATE autonomous_runs SET execution_run_id = ? WHERE id = ?`).run(executionRunId, id);
}

export function updateBugAnalysisIds(id: string, ids: string[]): void {
  db.prepare(`UPDATE autonomous_runs SET bug_analysis_ids = ? WHERE id = ?`).run(JSON.stringify(ids), id);
}

export function updateHealingReportIds(id: string, ids: string[]): void {
  db.prepare(`UPDATE autonomous_runs SET healing_report_ids = ? WHERE id = ?`).run(JSON.stringify(ids), id);
}

export function updateRunFinished(
  id: string,
  status: AutonomousRunStatus,
  finishedAt: string,
  errorMessage: string | null,
): void {
  db.prepare(`UPDATE autonomous_runs SET status = ?, finished_at = ?, error_message = ? WHERE id = ?`).run(
    status,
    finishedAt,
    errorMessage,
    id,
  );
}
