import axios from "axios";
import type { TestConfig } from "@enterprise-testing-portal/shared";

export async function fetchTestConfig(): Promise<TestConfig> {
  const response = await axios.get<TestConfig>("/api/test-config");
  return response.data;
}
