import type { Request, Response } from "express";
import { generatePlan, getPlan, reviewScenario, TestPlannerError } from "../planner/testPlannerAgent.js";
import { exportPlan } from "../planner/planExport.js";
import { AIServiceError } from "../ai/aiService.js";
import type { ProposedScenario, ReviewStatus, TestPlanWithScenarios } from "../planner/types.js";

export async function postTestPlan(
  req: Request,
  res: Response<TestPlanWithScenarios | { error: string }>,
): Promise<void> {
  const goal = typeof req.body?.goal === "string" ? req.body.goal : "";
  const module = typeof req.body?.module === "string" ? req.body.module : "";
  try {
    const plan = await generatePlan(goal, module);
    res.status(201).json(plan);
  } catch (err) {
    // AIServiceError (e.g. no API key configured) surfaces straight out of
    // dispatch() — a test plan has no partial value without the LLM, but
    // the status code should still be the real one (503/502), not a bare
    // 500, matching how Steps 6/7 surface the identical underlying failure.
    if (err instanceof TestPlannerError || err instanceof AIServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function getTestPlan(req: Request, res: Response<TestPlanWithScenarios | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test plan id." });
    return;
  }
  const plan = getPlan(id);
  if (!plan) {
    res.status(404).json({ error: `Unknown test plan: ${id}` });
    return;
  }
  res.json(plan);
}

const VALID_REVIEW_STATUSES: ReviewStatus[] = ["pending", "approved", "rejected", "needs-revision"];

export function patchScenarioReview(
  req: Request,
  res: Response<ProposedScenario | { error: string }>,
): void {
  const { id, scenarioId } = req.params;
  if (typeof id !== "string" || typeof scenarioId !== "string") {
    res.status(400).json({ error: "Missing test plan id or scenario id." });
    return;
  }
  const reviewStatus = req.body?.reviewStatus as ReviewStatus | undefined;
  if (!reviewStatus || !VALID_REVIEW_STATUSES.includes(reviewStatus)) {
    res.status(400).json({ error: `reviewStatus must be one of: ${VALID_REVIEW_STATUSES.join(", ")}` });
    return;
  }
  const reviewerNotes = typeof req.body?.reviewerNotes === "string" ? req.body.reviewerNotes : null;

  try {
    const scenario = reviewScenario(id, scenarioId, reviewStatus, reviewerNotes);
    res.json(scenario);
  } catch (err) {
    if (err instanceof TestPlannerError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function getTestPlanExport(req: Request, res: Response): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test plan id." });
    return;
  }
  try {
    const markdown = exportPlan(id);
    res.type("text/markdown").send(markdown);
  } catch (err) {
    if (err instanceof TestPlannerError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}
