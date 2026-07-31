import { useEffect, useState } from "react";
import type { TestConfig } from "@enterprise-testing-portal/shared";
import type { ApiState } from "../types/api";
import { fetchTestConfig } from "../services/testConfig";

export function useTestConfig(): ApiState<TestConfig> {
  const [state, setState] = useState<ApiState<TestConfig>>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    fetchTestConfig()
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
