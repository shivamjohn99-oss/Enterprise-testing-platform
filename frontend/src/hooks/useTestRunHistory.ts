import { useCallback, useEffect, useState } from "react";
import type { TestRunListResponse } from "@enterprise-testing-portal/shared";
import type { ApiState } from "../types/api";
import { listTestRuns } from "../services/testRuns";

const PAGE_SIZE = 20;

interface TestRunHistory {
  state: ApiState<TestRunListResponse>;
  refetch: () => void;
}

export function useTestRunHistory(): TestRunHistory {
  const [state, setState] = useState<ApiState<TestRunListResponse>>({ status: "loading" });
  const [refreshToken, setRefreshToken] = useState(0);
  const [trackedRefreshToken, setTrackedRefreshToken] = useState(refreshToken);

  if (refreshToken !== trackedRefreshToken) {
    setTrackedRefreshToken(refreshToken);
    setState({ status: "loading" });
  }

  useEffect(() => {
    let cancelled = false;

    listTestRuns(PAGE_SIZE, 0)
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
  }, [refreshToken]);

  const refetch = useCallback(() => setRefreshToken((token) => token + 1), []);

  return { state, refetch };
}
