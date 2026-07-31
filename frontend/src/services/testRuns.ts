import axios from "axios";
import type { TestRun, TestRunRequest } from "@enterprise-testing-portal/shared";

export async function startTestRun(payload: TestRunRequest): Promise<TestRun> {
  const response = await axios.post<TestRun>("/api/test-runs", payload);
  return response.data;
}
