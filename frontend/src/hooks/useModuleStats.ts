import { useCallback, useEffect, useState } from "react";
import type { ModuleStatsResponse } from "@enterprise-testing-portal/shared";
import type { ApiState } from "../types/api";
import { fetchModuleStats } from "../services/modules";

export function useModuleStats(): ApiState<ModuleStatsResponse> & { refetch: () => void } {
  const [state, setState] = useState<ApiState<ModuleStatsResponse>>({ status: "loading" });
  const [refetchToken, setRefetchToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetchModuleStats()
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
  }, [refetchToken]);

  const refetch = useCallback(() => setRefetchToken((token) => token + 1), []);

  return { ...state, refetch };
}
