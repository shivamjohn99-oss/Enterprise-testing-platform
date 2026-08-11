import type { WorkflowDiscoveryRun, WorkflowMap } from "../workflow-discovery/types.js";
import { db } from "./db.js";

interface WorkflowDiscoveryRow {
  id: string;
  module: string;
  entry_point: string;
  status: string;
  captured_map: string | null;
  ai_narrative: string | null;
  started_at: string;
  finished_at: string | null;
  error_message: string | null;
}

function rowToRun(row: WorkflowDiscoveryRow): WorkflowDiscoveryRun {
  return {
    id: row.id,
    module: row.module,
    entryPoint: row.entry_point,
    status: row.status as WorkflowDiscoveryRun["status"],
    capturedMap: row.captured_map ? (JSON.parse(row.captured_map) as WorkflowMap) : null,
    aiNarrative: row.ai_narrative,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    errorMessage: row.error_message,
  };
}

export function insertRun(run: WorkflowDiscoveryRun): void {
  db.prepare(
    `INSERT INTO workflow_discovery_runs (id, module, entry_point, status, captured_map, ai_narrative, started_at, finished_at, error_message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    run.id,
    run.module,
    run.entryPoint,
    run.status,
    run.capturedMap ? JSON.stringify(run.capturedMap) : null,
    run.aiNarrative,
    run.startedAt,
    run.finishedAt,
    run.errorMessage,
  );
}

export function updateRunCompleted(id: string, capturedMap: WorkflowMap, aiNarrative: string | null, finishedAt: string): void {
  db.prepare(
    `UPDATE workflow_discovery_runs SET status = 'completed', entry_point = ?, captured_map = ?, ai_narrative = ?, finished_at = ? WHERE id = ?`,
  ).run(capturedMap.entryPoint, JSON.stringify(capturedMap), aiNarrative, finishedAt, id);
}

export function updateRunFailed(id: string, errorMessage: string, finishedAt: string): void {
  db.prepare(
    `UPDATE workflow_discovery_runs SET status = 'failed', error_message = ?, finished_at = ? WHERE id = ?`,
  ).run(errorMessage, finishedAt, id);
}

export function getRun(id: string): WorkflowDiscoveryRun | undefined {
  const row = db.prepare(`SELECT * FROM workflow_discovery_runs WHERE id = ?`).get(id) as unknown as
    | WorkflowDiscoveryRow
    | undefined;
  return row ? rowToRun(row) : undefined;
}
