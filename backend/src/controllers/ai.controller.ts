import type { Request, Response } from "express";
import { dispatch } from "../ai/agentManager.js";
import { AIServiceError } from "../ai/aiService.js";
import { queryAiCallLogs, type AiCallLogEntry } from "../database/aiCallLogsRepository.js";

interface AiHealthResponse {
  reachable: boolean;
  status?: string;
  latencyMs?: number;
  errorMessage?: string;
}

export async function postAiHealth(
  req: Request,
  res: Response<AiHealthResponse | { reachable: false; error: string }>,
): Promise<void> {
  const module = typeof req.query.module === "string" ? req.query.module : undefined;

  try {
    const result = await dispatch({
      agentType: "health-check",
      task: "Reply with exactly the word: ok",
      module,
    });
    res.status(200).json({
      reachable: result.status === "success",
      status: result.status,
      latencyMs: result.latencyMs,
      errorMessage: result.errorMessage,
    });
  } catch (err) {
    if (err instanceof AIServiceError) {
      res.status(err.statusCode).json({ reachable: false, error: err.message });
      return;
    }
    throw err;
  }
}

export function getAiLogs(req: Request, res: Response<AiCallLogEntry[]>): void {
  const agentType = typeof req.query.agentType === "string" ? req.query.agentType : undefined;
  const from = typeof req.query.from === "string" ? req.query.from : undefined;
  const to = typeof req.query.to === "string" ? req.query.to : undefined;
  res.json(queryAiCallLogs({ agentType, from, to }));
}
