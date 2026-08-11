import type { Request, Response } from "express";
import { analyzeRun, BugAnalysisError, getAnalyses } from "../bug-analysis/bugAnalysisAgent.js";
import type { BugAnalysis } from "../bug-analysis/types.js";

export async function postAnalyzeRun(
  req: Request,
  res: Response<BugAnalysis[] | { error: string }>,
): Promise<void> {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test run id." });
    return;
  }
  try {
    const analyses = await analyzeRun(id);
    res.status(201).json(analyses);
  } catch (err) {
    if (err instanceof BugAnalysisError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function getRunAnalyses(req: Request, res: Response<BugAnalysis[] | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test run id." });
    return;
  }
  res.json(getAnalyses(id));
}
