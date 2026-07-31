import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import type { TestRun, TestRunRequest } from "@enterprise-testing-portal/shared";
import { config } from "../config/env.js";

/**
 * Whitelists, not string concatenation: moduleId/browser come from a web form,
 * so they are looked up here rather than placed directly into the spawned
 * command — this is what actually prevents command/path injection.
 */
const MODULE_SPEC_MAP: Record<string, string> = {
  "patient-registration": "tests/PatientRegistration.spec.js",
};

const BROWSER_PROJECT_MAP: Record<string, string> = {
  Chrome: "chromium",
};

export class RunnerError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

interface RunRecord extends TestRun {
  log: string[];
  emitter: EventEmitter;
}

const runs = new Map<string, RunRecord>();
let activeRunId: string | null = null;

function toTestRun(record: RunRecord): TestRun {
  return {
    id: record.id,
    request: record.request,
    status: record.status,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
    exitCode: record.exitCode,
  };
}

function buildArgs(request: TestRunRequest, specFile: string, project: string): string[] {
  const args = ["playwright", "test", specFile, `--project=${project}`];
  const isRegression = request.testTypes.includes("Regression");
  const isSmoke = request.testTypes.includes("Smoke");
  if (isSmoke && !isRegression) {
    args.push("--grep=@smoke");
  }
  return args;
}

export function startRun(request: TestRunRequest): TestRun {
  if (activeRunId) {
    throw new RunnerError("A test run is already in progress.", 409);
  }

  const specFile = MODULE_SPEC_MAP[request.moduleId];
  if (!specFile) {
    throw new RunnerError(`Unknown module: ${request.moduleId}`, 400);
  }

  const project = BROWSER_PROJECT_MAP[request.browser];
  if (!project) {
    throw new RunnerError(`Unknown browser: ${request.browser}`, 400);
  }

  if (!config.limsTestingProjectPath) {
    throw new RunnerError("LIMS_TESTING_PROJECT_PATH is not configured on the backend.", 500);
  }

  const id = randomUUID();
  const record: RunRecord = {
    id,
    request,
    status: "running",
    startedAt: new Date().toISOString(),
    log: [],
    emitter: new EventEmitter(),
  };
  runs.set(id, record);
  activeRunId = id;

  const args = buildArgs(request, specFile, project);
  let child;
  try {
    child = spawn("npx", args, {
      cwd: config.limsTestingProjectPath,
      shell: process.platform === "win32",
    });
  } catch (err) {
    activeRunId = null;
    runs.delete(id);
    const message = err instanceof Error ? err.message : "Unknown error";
    throw new RunnerError(`Failed to start test run: ${message}`, 500);
  }

  const appendOutput = (chunk: Buffer) => {
    const lines = chunk
      .toString()
      .split(/\r?\n/)
      .filter((line) => line.length > 0);
    for (const line of lines) {
      record.log.push(line);
      record.emitter.emit("line", line);
    }
  };

  child.stdout.on("data", appendOutput);
  child.stderr.on("data", appendOutput);

  child.on("close", (exitCode) => {
    record.status = exitCode === 0 ? "passed" : "failed";
    record.exitCode = exitCode ?? -1;
    record.finishedAt = new Date().toISOString();
    activeRunId = null;
    record.emitter.emit("done", toTestRun(record));
  });

  child.on("error", (err) => {
    record.status = "error";
    record.log.push(`Failed to start test run: ${err.message}`);
    record.finishedAt = new Date().toISOString();
    activeRunId = null;
    record.emitter.emit("line", `Failed to start test run: ${err.message}`);
    record.emitter.emit("done", toTestRun(record));
  });

  return toTestRun(record);
}

export function getRun(id: string): TestRun | undefined {
  const record = runs.get(id);
  return record ? toTestRun(record) : undefined;
}

export function getRunLog(id: string): string[] {
  return runs.get(id)?.log ?? [];
}

export function getRunEmitter(id: string): EventEmitter | undefined {
  return runs.get(id)?.emitter;
}
