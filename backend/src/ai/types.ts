export interface AICallResult {
  id: string;
  agentType: string;
  status: "success" | "refused" | "failure";
  text: string;
  refusalCategory: string | null;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  estimatedCostUsd: number;
  createdAt: string;
  errorMessage?: string;
}
