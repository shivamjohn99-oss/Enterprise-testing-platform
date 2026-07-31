import type { Request, Response } from "express";
import type { TestRun, TestRunRequest } from "@enterprise-testing-portal/shared";
import {
  RunnerError,
  getRun,
  getRunEmitter,
  getRunLog,
  startRun,
} from "../agents/playwrightRunner.service.js";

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

export function streamTestRun(req: Request, res: Response): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing test run id." });
    return;
  }

  const run = getRun(id);
  const maybeEmitter = getRunEmitter(id);
  if (!run || !maybeEmitter) {
    res.status(404).json({ error: `Unknown test run: ${id}` });
    return;
  }
  const emitter = maybeEmitter;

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
