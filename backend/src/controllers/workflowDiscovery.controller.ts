import type { Request, Response } from "express";
import {
  compareRun,
  getDiscoveryRun,
  runDiscovery,
  WorkflowDiscoveryError,
} from "../workflow-discovery/discoveryRunner.js";
import type { WorkflowComparison, WorkflowDiscoveryRun } from "../workflow-discovery/types.js";

export async function postDiscoveryRun(
  req: Request,
  res: Response<WorkflowDiscoveryRun | { error: string }>,
): Promise<void> {
  const module = typeof req.body?.module === "string" ? req.body.module : undefined;
  if (!module) {
    res.status(400).json({ error: "Missing required field: module." });
    return;
  }
  try {
    const run = await runDiscovery(module);
    res.status(201).json(run);
  } catch (err) {
    if (err instanceof WorkflowDiscoveryError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function getDiscoveryRunById(
  req: Request,
  res: Response<WorkflowDiscoveryRun | { error: string }>,
): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing discovery run id." });
    return;
  }
  const run = getDiscoveryRun(id);
  if (!run) {
    res.status(404).json({ error: `Unknown discovery run: ${id}` });
    return;
  }
  res.json(run);
}

export function getDiscoveryComparison(
  req: Request,
  res: Response<WorkflowComparison | { error: string }>,
): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing discovery run id." });
    return;
  }
  try {
    res.json(compareRun(id));
  } catch (err) {
    if (err instanceof WorkflowDiscoveryError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}
