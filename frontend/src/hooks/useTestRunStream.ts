import { useEffect, useState } from "react";
import type { TestRun, TestRunStatus } from "@enterprise-testing-portal/shared";

interface TestRunStreamState {
  lines: string[];
  status: TestRunStatus | "idle";
  finalRun: TestRun | null;
}

export function useTestRunStream(runId: string | null): TestRunStreamState {
  const [trackedRunId, setTrackedRunId] = useState<string | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [status, setStatus] = useState<TestRunStatus | "idle">("idle");
  const [finalRun, setFinalRun] = useState<TestRun | null>(null);

  if (runId !== trackedRunId) {
    setTrackedRunId(runId);
    setLines([]);
    setFinalRun(null);
    setStatus(runId ? "running" : "idle");
  }

  useEffect(() => {
    if (!runId) return;

    const source = new EventSource(`/api/test-runs/${runId}/stream`);

    source.addEventListener("line", (event) => {
      const line = JSON.parse((event as MessageEvent<string>).data) as string;
      setLines((prev) => [...prev, line]);
    });

    source.addEventListener("done", (event) => {
      const run = JSON.parse((event as MessageEvent<string>).data) as TestRun;
      setFinalRun(run);
      setStatus(run.status);
      source.close();
    });

    return () => {
      source.close();
    };
  }, [runId]);

  return { lines, status, finalRun };
}
