import { useEffect, useState } from "react";
import type { EnrichedTestRunResult } from "@enterprise-testing-portal/shared";
import type { ApiState } from "../types/api";
import { getTestRunResults } from "../services/testRuns";

/** Same trigger shape as useTestRunDetail.ts — null runId means "don't fetch." */
export function useTestRunResults(runId: string | null): ApiState<EnrichedTestRunResult[]> | null {
  const [trackedRunId, setTrackedRunId] = useState<string | null>(null);
  const [state, setState] = useState<ApiState<EnrichedTestRunResult[]> | null>(null);

  if (runId !== trackedRunId) {
    setTrackedRunId(runId);
    setState(runId ? { status: "loading" } : null);
  }

  useEffect(() => {
    if (!runId) return;

    let cancelled = false;

    getTestRunResults(runId)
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
