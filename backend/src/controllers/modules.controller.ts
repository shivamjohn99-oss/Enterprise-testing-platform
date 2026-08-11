import type { Request, Response } from "express";
import type { ModuleStatsResponse } from "@enterprise-testing-portal/shared";
import { getAllModuleStats } from "../modules/moduleStatsService.js";

export function listModuleStats(req: Request, res: Response<ModuleStatsResponse | { error: string }>): void {
  try {
    res.json(getAllModuleStats());
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to compute module stats.";
    res.status(500).json({ error: message });
  }
}
