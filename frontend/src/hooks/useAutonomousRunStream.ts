import { useEffect, useState } from "react";
import type { AutonomousRun, AutonomousStageEvent } from "@enterprise-testing-portal/shared";

interface AutonomousRunStreamState {
  stages: AutonomousStageEvent[];
  finalRun: AutonomousRun | null;
  isRunning: boolean;
}

/** Same SSE shape as useTestRunStream.ts — "stage" events replace "line" events, run object arrives on "done". */
export function useAutonomousRunStream(runId: string | null): AutonomousRunStreamState {
  const [trackedRunId, setTrackedRunId] = useState<string | null>(null);
  const [stages, setStages] = useState<AutonomousStageEvent[]>([]);
  const [finalRun, setFinalRun] = useState<AutonomousRun | null>(null);

  if (runId !== trackedRunId) {
    setTrackedRunId(runId);
    setStages([]);
    setFinalRun(null);
  }

  useEffect(() => {
    if (!runId) return;

    const source = new EventSource(`/api/autonomous/runs/${runId}/stream`);

    source.addEventListener("stage", (event) => {
      const stage = JSON.parse((event as MessageEvent<string>).data) as AutonomousStageEvent;
      setStages((prev) => [...prev, stage]);
    });

    source.addEventListener("done", (event) => {
      const run = JSON.parse((event as MessageEvent<string>).data) as AutonomousRun;
      setFinalRun(run);
      source.close();
    });

    return () => {
      source.close();
    };
  }, [runId]);

  return { stages, finalRun, isRunning: Boolean(runId) && !finalRun };
}
