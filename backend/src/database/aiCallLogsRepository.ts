import { db } from "./db.js";
import type { AICallResult } from "../ai/types.js";

interface AiCallLogInput extends AICallResult {
  prompt: string;
}

export function insertAiCallLog(entry: AiCallLogInput): void {
  db.prepare(
    `INSERT INTO ai_call_logs
     (id, agent_type, prompt, response, status, refusal_category, input_tokens, output_tokens, latency_ms, estimated_cost, error_message, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    entry.id,
    entry.agentType,
    entry.prompt,
    entry.text,
    entry.status,
    entry.refusalCategory,
    entry.inputTokens,
    entry.outputTokens,
    entry.latencyMs,
    entry.estimatedCostUsd,
    entry.errorMessage ?? null,
    entry.createdAt,
  );
}

interface AiCallLogRow {
  id: string;
  agent_type: string;
  prompt: string;
  response: string;
  status: string;
  refusal_category: string | null;
  input_tokens: number;
  output_tokens: number;
  latency_ms: number;
  estimated_cost: number;
  error_message: string | null;
  created_at: string;
}

export interface AiCallLogEntry {
  id: string;
  agentType: string;
  prompt: string;
  response: string;
  status: string;
  refusalCategory: string | null;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  estimatedCostUsd: number;
  errorMessage: string | null;
  createdAt: string;
}

function rowToLog(row: AiCallLogRow): AiCallLogEntry {
  return {
    id: row.id,
    agentType: row.agent_type,
    prompt: row.prompt,
    response: row.response,
    status: row.status,
    refusalCategory: row.refusal_category,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    latencyMs: row.latency_ms,
    estimatedCostUsd: row.estimated_cost,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  };
}

export interface AiCallLogFilter {
  agentType?: string;
  from?: string;
  to?: string;
}

export function queryAiCallLogs(filter: AiCallLogFilter): AiCallLogEntry[] {
  const clauses: string[] = [];
  const params: string[] = [];

  if (filter.agentType) {
    clauses.push("agent_type = ?");
    params.push(filter.agentType);
  }
  if (filter.from) {
    clauses.push("created_at >= ?");
    params.push(filter.from);
  }
  if (filter.to) {
    clauses.push("created_at <= ?");
    params.push(filter.to);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM ai_call_logs ${where} ORDER BY created_at DESC`)
    .all(...params) as unknown as AiCallLogRow[];
  return rows.map(rowToLog);
}
