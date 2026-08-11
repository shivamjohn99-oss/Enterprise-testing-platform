import { randomUUID } from "node:crypto";
import type {
  OverallExecutionSummary,
  TestRun,
  TestRunRequest,
  TestRunResult,
  TestRunStatus,
} from "@enterprise-testing-portal/shared";
import { db } from "./db.js";

interface TestRunRow {
  id: string;
  request: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  exit_code: number | null;
  module_id: string | null;
  total_tests: number | null;
  passed_count: number | null;
  failed_count: number | null;
  skipped_count: number | null;
  allure_report_path: string | null;
  excel_report_path: string | null;
  triggered_by: string | null;
}

function rowToTestRun(row: TestRunRow): TestRun {
  return {
    id: row.id,
    request: JSON.parse(row.request) as TestRunRequest,
    status: row.status as TestRunStatus,
    startedAt: row.started_at,
    finishedAt: row.finished_at ?? undefined,
    exitCode: row.exit_code ?? undefined,
    moduleId: row.module_id ?? undefined,
    totalTests: row.total_tests ?? undefined,
    passedCount: row.passed_count ?? undefined,
    failedCount: row.failed_count ?? undefined,
    skippedCount: row.skipped_count ?? undefined,
    allureReportPath: row.allure_report_path ?? undefined,
    excelReportPath: row.excel_report_path ?? undefined,
    triggeredBy: row.triggered_by ?? undefined,
  };
}

export function insertRun(run: TestRun): void {
  db.prepare(
    `INSERT INTO test_runs (id, request, status, started_at, finished_at, exit_code, module_id, triggered_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    run.id,
    JSON.stringify(run.request),
    run.status,
    run.startedAt,
    run.finishedAt ?? null,
    run.exitCode ?? null,
    run.request.moduleId,
    run.triggeredBy ?? null,
  );
}

export function updateRunStatus(
  id: string,
  status: TestRunStatus,
  finishedAt: string,
  exitCode: number,
): void {
  db.prepare(`UPDATE test_runs SET status = ?, finished_at = ?, exit_code = ? WHERE id = ?`).run(
    status,
    finishedAt,
    exitCode,
    id,
  );
}

/** Called once structured Playwright JSON-reporter results have been parsed for a finished run. */
export function updateRunCounts(
  id: string,
  totalTests: number,
  passedCount: number,
  failedCount: number,
  skippedCount: number,
): void {
  db.prepare(
    `UPDATE test_runs SET total_tests = ?, passed_count = ?, failed_count = ?, skipped_count = ? WHERE id = ?`,
  ).run(totalTests, passedCount, failedCount, skippedCount, id);
}

export function updateRunReportPaths(
  id: string,
  { allureReportPath, excelReportPath }: { allureReportPath?: string; excelReportPath?: string },
): void {
  if (allureReportPath !== undefined) {
    db.prepare(`UPDATE test_runs SET allure_report_path = ? WHERE id = ?`).run(allureReportPath, id);
  }
  if (excelReportPath !== undefined) {
    db.prepare(`UPDATE test_runs SET excel_report_path = ? WHERE id = ?`).run(excelReportPath, id);
  }
}

export function appendLogLine(runId: string, lineNumber: number, content: string): void {
  db.prepare(`INSERT INTO test_run_logs (run_id, line_number, content) VALUES (?, ?, ?)`).run(
    runId,
    lineNumber,
    content,
  );
}

export function getRun(id: string): TestRun | undefined {
  const row = db.prepare(`SELECT * FROM test_runs WHERE id = ?`).get(id) as unknown as
    | TestRunRow
    | undefined;
  return row ? rowToTestRun(row) : undefined;
}

export function getRunLog(id: string): string[] {
  const rows = db
    .prepare(`SELECT content FROM test_run_logs WHERE run_id = ? ORDER BY line_number ASC`)
    .all(id) as unknown as { content: string }[];
  return rows.map((row) => row.content);
}

export function listRuns(limit: number, offset: number): { items: TestRun[]; total: number } {
  const rows = db
    .prepare(`SELECT * FROM test_runs ORDER BY started_at DESC LIMIT ? OFFSET ?`)
    .all(limit, offset) as unknown as TestRunRow[];
  const { count } = db.prepare(`SELECT COUNT(*) AS count FROM test_runs`).get() as unknown as {
    count: number;
  };
  return { items: rows.map(rowToTestRun), total: count };
}

/** Most recent run for a module, any status — used to populate the Dashboard's "Last Execution" / Pass-Fail card. */
export function getLatestRunForModule(moduleId: string): TestRun | undefined {
  const row = db
    .prepare(`SELECT * FROM test_runs WHERE module_id = ? ORDER BY started_at DESC LIMIT 1`)
    .get(moduleId) as unknown as TestRunRow | undefined;
  return row ? rowToTestRun(row) : undefined;
}

/**
 * Cross-module figures for the Dashboard's global cards. Computed with SQL
 * aggregates (COUNT, AVG over julianday() deltas) rather than pulling every
 * row into JS — the runs table can grow indefinitely, this query shouldn't.
 */
export function getOverallExecutionSummary(): OverallExecutionSummary {
  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM test_runs`).get() as unknown as {
    total: number;
  };

  const { avgMs } = db
    .prepare(
      `SELECT AVG((julianday(finished_at) - julianday(started_at)) * 86400000) AS avgMs
       FROM test_runs WHERE finished_at IS NOT NULL`,
    )
    .get() as unknown as { avgMs: number | null };

  const latestRow = db
    .prepare(`SELECT * FROM test_runs ORDER BY started_at DESC LIMIT 1`)
    .get() as unknown as TestRunRow | undefined;
  const latest = latestRow ? rowToTestRun(latestRow) : undefined;

  let latestPassRatePct: number | null = null;
  let latestFailRatePct: number | null = null;
  if (latest?.totalTests) {
    latestPassRatePct = Math.round(((latest.passedCount ?? 0) / latest.totalTests) * 100);
    latestFailRatePct = Math.round(((latest.failedCount ?? 0) / latest.totalTests) * 100);
  }

  return {
    lastExecution: latest
      ? {
          runId: latest.id,
          moduleId: latest.request.moduleId,
          status: latest.status,
          startedAt: latest.startedAt,
        }
      : undefined,
    latestPassRatePct,
    latestFailRatePct,
    averageExecutionTimeMs: avgMs ?? null,
    totalExecutions: total,
    // automationCoveragePct is computed in moduleStatsService.ts, which
    // already holds every module's coveragePct — recomputing it here would
    // mean this function needs the module registry too, duplicating that
    // dependency for no benefit.
    automationCoveragePct: null,
  };
}

interface TestRunResultRow {
  id: string;
  run_id: string;
  test_case_id: string | null;
  title: string;
  status: string;
  duration_ms: number;
  started_at: string | null;
  error_message: string | null;
  stack_trace: string | null;
  screenshot_path: string | null;
  console_logs: string | null;
  network_logs: string | null;
}

function rowToTestRunResult(row: TestRunResultRow): TestRunResult {
  return {
    id: row.id,
    runId: row.run_id,
    testCaseId: row.test_case_id,
    title: row.title,
    status: row.status as TestRunResult["status"],
    durationMs: row.duration_ms,
    startedAt: row.started_at ?? undefined,
    errorMessage: row.error_message ?? undefined,
    stackTrace: row.stack_trace ?? undefined,
    screenshotPath: row.screenshot_path ?? undefined,
    consoleLogs: row.console_logs ?? undefined,
    networkLogs: row.network_logs ?? undefined,
  };
}

export function insertTestRunResults(
  runId: string,
  results: Omit<TestRunResult, "id" | "runId">[],
): void {
  const insert = db.prepare(
    `INSERT INTO test_run_results
       (id, run_id, test_case_id, title, status, duration_ms, started_at, error_message, stack_trace, screenshot_path, console_logs, network_logs)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const result of results) {
    insert.run(
      randomUUID(),
      runId,
      result.testCaseId,
      result.title,
      result.status,
      result.durationMs,
      result.startedAt ?? null,
      result.errorMessage ?? null,
      result.stackTrace ?? null,
      result.screenshotPath ?? null,
      result.consoleLogs ?? null,
      result.networkLogs ?? null,
    );
  }
}

export function getTestRunResults(runId: string): TestRunResult[] {
  const rows = db
    .prepare(`SELECT * FROM test_run_results WHERE run_id = ? ORDER BY id ASC`)
    .all(runId) as unknown as TestRunResultRow[];
  return rows.map(rowToTestRunResult);
}
