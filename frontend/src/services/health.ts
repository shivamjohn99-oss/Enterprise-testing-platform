import axios from "axios";
import type { HealthStatus } from "@enterprise-testing-portal/shared";

export async function fetchHealth(): Promise<HealthStatus> {
  const response = await axios.get<HealthStatus>("/api/health");
  return response.data;
}
