import axios from "axios";
import type {
  BugAnalysis,
  EnrichedTestRunResult,
  TestRunDetail,
  TestRunListResponse,
  TestRunRequest,
  TestRun,
} from "@enterprise-testing-portal/shared";

export async function startTestRun(payload: TestRunRequest): Promise<TestRun> {
  const response = await axios.post<TestRun>("/api/test-runs", payload);
  return response.data;
}

/** Kills the real OS process tree for an in-flight run — see backend/src/agents/playwrightRunner.service.ts::stopRun(). */
export async function stopTestRun(id: string): Promise<TestRun> {
  const response = await axios.post<TestRun>(`/api/test-runs/${id}/stop`);
  return response.data;
}

export async function listTestRuns(
  limit: number,
  offset: number,
): Promise<TestRunListResponse> {
  const response = await axios.get<TestRunListResponse>("/api/test-runs", {
    params: { limit, offset },
  });
  return response.data;
}

export async function getTestRun(id: string): Promise<TestRunDetail> {
  const response = await axios.get<TestRunDetail>(`/api/test-runs/${id}`);
  return response.data;
}

export async function getTestRunResults(id: string): Promise<EnrichedTestRunResult[]> {
  const response = await axios.get<EnrichedTestRunResult[]>(`/api/test-runs/${id}/results`);
  return response.data;
}

export async function getBugAnalyses(id: string): Promise<BugAnalysis[]> {
  const response = await axios.get<BugAnalysis[]>(`/api/test-runs/${id}/analysis`);
  return response.data;
}

/** Triggers AI (or known-defect-match) analysis of every failed test in the run — see backend/src/bug-analysis/bugAnalysisAgent.ts for the 404/409/400 cases this can reject with. */
export async function analyzeTestRun(id: string): Promise<BugAnalysis[]> {
  const response = await axios.post<BugAnalysis[]>(`/api/test-runs/${id}/analyze`);
  return response.data;
}
