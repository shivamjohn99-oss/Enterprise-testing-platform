import { useEffect, useState } from "react";
import type { HealthStatus } from "@enterprise-testing-portal/shared";
import type { ApiState } from "../types/api";
import { fetchHealth } from "../services/health";

export function useHealthStatus(): ApiState<HealthStatus> {
  const [state, setState] = useState<ApiState<HealthStatus>>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    fetchHealth()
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
  }, []);

  return state;
}
