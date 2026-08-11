import { useEffect, useState } from "react";
import type { GeneratedTestCandidate } from "@enterprise-testing-portal/shared";
import type { ApiState } from "../types/api";
import { getAutonomousRunCandidates } from "../services/autonomous";

/** Same trigger/refresh shape as useBugAnalyses.ts — null runId means "don't fetch," refreshKey forces a reload (e.g. after approving/rejecting a candidate). */
export function useGeneratedCandidates(
  autonomousRunId: string | null,
  refreshKey = 0,
): ApiState<GeneratedTestCandidate[]> | null {
  const [trackedKey, setTrackedKey] = useState<string | null>(null);
  const [state, setState] = useState<ApiState<GeneratedTestCandidate[]> | null>(null);

  const key = autonomousRunId ? `${autonomousRunId}:${refreshKey}` : null;
  if (key !== trackedKey) {
    setTrackedKey(key);
    setState(autonomousRunId ? { status: "loading" } : null);
  }

  useEffect(() => {
    if (!autonomousRunId) return;

    let cancelled = false;

    getAutonomousRunCandidates(autonomousRunId)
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
  }, [autonomousRunId, refreshKey]);

  return state;
}
