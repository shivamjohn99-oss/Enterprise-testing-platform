import { useEffect, useState } from "react";
import type { BugAnalysis } from "@enterprise-testing-portal/shared";
import type { ApiState } from "../types/api";
import { getBugAnalyses } from "../services/testRuns";

/** Same trigger shape as useTestRunResults.ts — null runId means "don't fetch." Re-fetches whenever refreshKey changes, so a caller can force a reload after POSTing a new analysis. */
export function useBugAnalyses(
  runId: string | null,
  refreshKey = 0,
): ApiState<BugAnalysis[]> | null {
  const [trackedKey, setTrackedKey] = useState<string | null>(null);
  const [state, setState] = useState<ApiState<BugAnalysis[]> | null>(null);

  const key = runId ? `${runId}:${refreshKey}` : null;
  if (key !== trackedKey) {
    setTrackedKey(key);
    setState(runId ? { status: "loading" } : null);
  }

  useEffect(() => {
    if (!runId) return;

    let cancelled = false;

    getBugAnalyses(runId)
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
  }, [runId, refreshKey]);

  return state;
}
