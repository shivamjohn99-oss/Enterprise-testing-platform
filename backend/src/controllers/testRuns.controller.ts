import type { Request, Response } from "express";
import type {
  EnrichedTestRunResult,
  TestRun,
  TestRunDetail,
  TestRunListResponse,
  TestRunRequest,
} from "@enterprise-testing-portal/shared";
import {
  RunnerError,
  getEnrichedRunResults,
  getRun,
  getRunEmitter,
  getRunLog,
  listRuns,
  startRun,
  stopRun,
} from "../agents/playwrightRunner.service.js";

const DEFAULT_PAGE_SIZE = 20;

export function postTestRun(req: Request, res: Response<TestRun | { error: string }>): void {
  try {
    const run = startRun(req.body as TestRunRequest);
    res.status(202).json(run);
  } catch (err) {
    if (err instanceof RunnerError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function postStopTestRun(req: Request, res: Response<TestRun | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test run id." });
    return;
  }
  try {
    const run = stopRun(id);
    res.status(200).json(run);
  } catch (err) {
    if (err instanceof RunnerError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function listTestRuns(req: Request, res: Response<TestRunListResponse>): void {
  const limit = Number(req.query.limit ?? DEFAULT_PAGE_SIZE);
  const offset = Number(req.query.offset ?? 0);
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : DEFAULT_PAGE_SIZE;
  const safeOffset = Number.isFinite(offset) && offset >= 0 ? offset : 0;

  res.json(listRuns(safeLimit, safeOffset));
}

export function downloadAllureReport(req: Request, res: Response): void {
  const { id } = req.params;
  const run = typeof id === "string" ? getRun(id) : undefined;
  if (!run) {
    res.status(404).json({ error: `Unknown test run: ${id}` });
    return;
  }
  if (!run.allureReportPath) {
    res.status(404).json({ error: "No Allure report is available for this run." });
    return;
  }
  res.redirect(run.allureReportPath);
}

export function downloadExcelReport(req: Request, res: Response): void {
  const { id } = req.params;
  const run = typeof id === "string" ? getRun(id) : undefined;
  if (!run) {
    res.status(404).json({ error: `Unknown test run: ${id}` });
    return;
  }
  if (!run.excelReportPath) {
    res.status(404).json({ error: "No Excel report is available for this run." });
    return;
  }
  res.download(run.excelReportPath, `test-run-${run.id}.xlsx`);
}

export function getTestRunResults(
  req: Request,
  res: Response<EnrichedTestRunResult[] | { error: string }>,
): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test run id." });
    return;
  }

  const results = getEnrichedRunResults(id);
  if (!results) {
    res.status(404).json({ error: `Unknown test run: ${id}` });
    return;
  }

  res.json(results);
}

export function getTestRun(req: Request, res: Response<TestRunDetail | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test run id." });
    return;
  }

  const run = getRun(id);
  if (!run) {
    res.status(404).json({ error: `Unknown test run: ${id}` });
    return;
  }

  res.json({ ...run, log: getRunLog(id) });
}

export function streamTestRun(req: Request, res: Response): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test run id." });
    return;
  }

  const run = getRun(id);
  if (!run) {
    res.status(404).json({ error: `Unknown test run: ${id}` });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  for (const line of getRunLog(id)) {
    res.write(`event: line\ndata: ${JSON.stringify(line)}\n\n`);
  }

  if (run.status !== "running") {
    res.write(`event: done\ndata: ${JSON.stringify(run)}\n\n`);
    res.end();
    return;
  }

  // A "running" record always has a live emitter in this process — the only
  // way a run reaches "running" is via startRun() in the current process,
  // and any run left "running" by a previous process is swept to "error" at
  // startup (see database/db.ts). This branch exists as a defensive
  // fallback, not an expected path.
  const maybeEmitter = getRunEmitter(id);
  if (!maybeEmitter) {
    res.write(`event: done\ndata: ${JSON.stringify({ ...run, status: "error" })}\n\n`);
    res.end();
    return;
  }
  const emitter = maybeEmitter;

  const onLine = (line: string) => {
    res.write(`event: line\ndata: ${JSON.stringify(line)}\n\n`);
  };
  const onDone = (finished: TestRun) => {
    res.write(`event: done\ndata: ${JSON.stringify(finished)}\n\n`);
    cleanup();
    res.end();
  };
  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 15000);

  function cleanup() {
    clearInterval(heartbeat);
    emitter.off("line", onLine);
    emitter.off("done", onDone);
  }

  emitter.on("line", onLine);
  emitter.on("done", onDone);

  req.on("close", cleanup);
}
