import axios from "axios";
import type { ModuleStatsResponse } from "@enterprise-testing-portal/shared";

export async function fetchModuleStats(): Promise<ModuleStatsResponse> {
  const response = await axios.get<ModuleStatsResponse>("/api/modules");
  return response.data;
}
