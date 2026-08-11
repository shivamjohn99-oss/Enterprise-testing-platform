import type { Request, Response } from "express";
import {
  approveReport,
  attemptHeal,
  getReport,
  HealingError,
  listPendingReports,
  rejectReport,
} from "../healing/healingAgent.js";
import { applyReport } from "../healing/applyHealing.js";
import type { HealingReport } from "../healing/types.js";

export async function postHeal(req: Request, res: Response<HealingReport | { error: string }>): Promise<void> {
  const { id, testCaseId } = req.params;
  if (typeof id !== "string" || typeof testCaseId !== "string") {
    res.status(400).json({ error: "Missing test run id or test case id." });
    return;
  }
  try {
    const report = await attemptHeal(id, testCaseId);
    res.status(201).json(report);
  } catch (err) {
    if (err instanceof HealingError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function getHealingReport(req: Request, res: Response<HealingReport | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing healing report id." });
    return;
  }
  const report = getReport(id);
  if (!report) {
    res.status(404).json({ error: `Unknown healing report: ${id}` });
    return;
  }
  res.json(report);
}

export function listHealingReports(req: Request, res: Response<HealingReport[] | { error: string }>): void {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  if (status && status !== "pending-approval") {
    res.status(400).json({ error: 'Only ?status=pending-approval is supported.' });
    return;
  }
  res.json(listPendingReports());
}

export function postApprove(req: Request, res: Response<HealingReport | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing healing report id." });
    return;
  }
  const approvedBy = typeof req.body?.approvedBy === "string" ? req.body.approvedBy : null;
  try {
    res.json(approveReport(id, approvedBy));
  } catch (err) {
    if (err instanceof HealingError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function postReject(req: Request, res: Response<HealingReport | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing healing report id." });
    return;
  }
  try {
    res.json(rejectReport(id));
  } catch (err) {
    if (err instanceof HealingError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function postApply(req: Request, res: Response<HealingReport | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing healing report id." });
    return;
  }
  try {
    res.json(applyReport(id));
  } catch (err) {
    if (err instanceof HealingError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}
