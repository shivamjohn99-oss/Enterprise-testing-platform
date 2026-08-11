export interface AIProviderRequest {
  systemPrompt?: string;
  userPrompt: string;
  maxTokens: number;
}

export interface AIProviderResponse {
  text: string;
  refused: boolean;
  refusalCategory: string | null;
  inputTokens: number;
  outputTokens: number;
  model: string;
}

export interface AIProvider {
  complete(request: AIProviderRequest): Promise<AIProviderResponse>;
}
