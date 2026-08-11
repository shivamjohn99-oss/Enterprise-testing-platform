import type { Request, Response } from "express";
import type {
  AutonomousRun,
  AutonomousRunListResponse,
  AutonomousRunRequest,
  GeneratedTestCandidate,
} from "@enterprise-testing-portal/shared";
import { getAutonomousRun, getAutonomousRunEmitter, listAutonomousRuns, OrchestratorError, startAutonomousRun } from "../orchestrator/orchestrator.js";
import { listCandidatesForRun, reviewCandidate, TestGeneratorError } from "../agents-autonomous/testGeneratorAgent.js";

const DEFAULT_PAGE_SIZE = 20;

export function postAutonomousRun(req: Request, res: Response<AutonomousRun | { error: string }>): void {
  try {
    const run = startAutonomousRun(req.body as AutonomousRunRequest);
    res.status(202).json(run);
  } catch (err) {
    if (err instanceof OrchestratorError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function getAutonomousRunById(req: Request, res: Response<AutonomousRun | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing autonomous run id." });
    return;
  }
  const run = getAutonomousRun(id);
  if (!run) {
    res.status(404).json({ error: `Unknown autonomous run: ${id}` });
    return;
  }
  res.json(run);
}

export function listAutonomousRunsHandler(req: Request, res: Response<AutonomousRunListResponse>): void {
  const limit = Number(req.query.limit ?? DEFAULT_PAGE_SIZE);
  const offset = Number(req.query.offset ?? 0);
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : DEFAULT_PAGE_SIZE;
  const safeOffset = Number.isFinite(offset) && offset >= 0 ? offset : 0;

  res.json(listAutonomousRuns(safeLimit, safeOffset));
}

/** Same shape as testRuns.controller.ts::streamTestRun — "stage" events replace "line" events. */
export function streamAutonomousRun(req: Request, res: Response): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing autonomous run id." });
    return;
  }

  const run = getAutonomousRun(id);
  if (!run) {
    res.status(404).json({ error: `Unknown autonomous run: ${id}` });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  for (const stage of run.stages) {
    res.write(`event: stage\ndata: ${JSON.stringify(stage)}\n\n`);
  }

  if (run.status !== "running") {
    res.write(`event: done\ndata: ${JSON.stringify(run)}\n\n`);
    res.end();
    return;
  }

  const maybeEmitter = getAutonomousRunEmitter(id);
  if (!maybeEmitter) {
    res.write(`event: done\ndata: ${JSON.stringify({ ...run, status: "error" })}\n\n`);
    res.end();
    return;
  }
  const emitter = maybeEmitter;

  const onStage = (stage: unknown) => {
    res.write(`event: stage\ndata: ${JSON.stringify(stage)}\n\n`);
  };
  const onDone = (finished: AutonomousRun) => {
    res.write(`event: done\ndata: ${JSON.stringify(finished)}\n\n`);
    cleanup();
    res.end();
  };
  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 15000);

  function cleanup() {
    clearInterval(heartbeat);
    emitter.off("stage", onStage);
    emitter.off("done", onDone);
  }

  emitter.on("stage", onStage);
  emitter.on("done", onDone);

  req.on("close", cleanup);
}

export function getAutonomousRunCandidates(
  req: Request,
  res: Response<GeneratedTestCandidate[] | { error: string }>,
): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing autonomous run id." });
    return;
  }
  if (!getAutonomousRun(id)) {
    res.status(404).json({ error: `Unknown autonomous run: ${id}` });
    return;
  }
  res.json(listCandidatesForRun(id));
}

export function patchCandidateReview(
  req: Request,
  res: Response<GeneratedTestCandidate | { error: string }>,
): void {
  const { candidateId } = req.params;
  if (typeof candidateId !== "string") {
    res.status(400).json({ error: "Missing candidate id." });
    return;
  }
  const reviewStatus = req.body?.reviewStatus as "approved" | "rejected" | undefined;
  if (reviewStatus !== "approved" && reviewStatus !== "rejected") {
    res.status(400).json({ error: 'reviewStatus must be "approved" or "rejected".' });
    return;
  }
  const reviewerNotes = typeof req.body?.reviewerNotes === "string" ? req.body.reviewerNotes : null;

  try {
    const candidate = reviewCandidate(candidateId, reviewStatus, reviewerNotes);
    res.json(candidate);
  } catch (err) {
    if (err instanceof TestGeneratorError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}
