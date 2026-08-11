import axios from "axios";
import type {
  AutonomousRun,
  AutonomousRunListResponse,
  AutonomousRunRequest,
  GeneratedTestCandidate,
} from "@enterprise-testing-portal/shared";

export async function startAutonomousRun(payload: AutonomousRunRequest): Promise<AutonomousRun> {
  const response = await axios.post<AutonomousRun>("/api/autonomous/runs", payload);
  return response.data;
}

export async function getAutonomousRun(id: string): Promise<AutonomousRun> {
  const response = await axios.get<AutonomousRun>(`/api/autonomous/runs/${id}`);
  return response.data;
}

export async function listAutonomousRuns(limit: number, offset: number): Promise<AutonomousRunListResponse> {
  const response = await axios.get<AutonomousRunListResponse>("/api/autonomous/runs", { params: { limit, offset } });
  return response.data;
}

export async function getAutonomousRunCandidates(id: string): Promise<GeneratedTestCandidate[]> {
  const response = await axios.get<GeneratedTestCandidate[]>(`/api/autonomous/runs/${id}/candidates`);
  return response.data;
}

export async function reviewCandidate(
  candidateId: string,
  reviewStatus: "approved" | "rejected",
  reviewerNotes?: string,
): Promise<GeneratedTestCandidate> {
  const response = await axios.patch<GeneratedTestCandidate>(`/api/autonomous/candidates/${candidateId}`, {
    reviewStatus,
    reviewerNotes,
  });
  return response.data;
}
