import { useEffect, useState } from "react";
import type { TestRunDetail } from "@enterprise-testing-portal/shared";
import type { ApiState } from "../types/api";
import { getTestRun } from "../services/testRuns";

export function useTestRunDetail(runId: string | null): ApiState<TestRunDetail> | null {
  const [trackedRunId, setTrackedRunId] = useState<string | null>(null);
  const [state, setState] = useState<ApiState<TestRunDetail> | null>(null);

  if (runId !== trackedRunId) {
    setTrackedRunId(runId);
    setState(runId ? { status: "loading" } : null);
  }

  useEffect(() => {
    if (!runId) return;

    let cancelled = false;

    getTestRun(runId)
      .then((data) => {
        if (!cancelled) setState({ status: "success", data });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : "Unknown error";
          setState({ status: "error", error: message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [runId]);

  return state;
}
