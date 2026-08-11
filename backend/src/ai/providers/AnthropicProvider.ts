import Anthropic from "@anthropic-ai/sdk";
import type { AIProvider, AIProviderRequest, AIProviderResponse } from "./AIProvider.js";

export class AnthropicProvider implements AIProvider {
  private readonly client: Anthropic;
  private readonly model: string;

  constructor(apiKey: string, model: string, timeoutMs: number) {
    this.client = new Anthropic({ apiKey, timeout: timeoutMs });
    this.model = model;
  }

  async complete(request: AIProviderRequest): Promise<AIProviderResponse> {
    const response = await this.client.beta.messages.create({
      model: this.model,
      max_tokens: request.maxTokens,
      thinking: { type: "adaptive" },
      // Lets the API retry a refusal against a fallback model server-side —
      // see plans/DECISIONS.md ("AI provider fallback strategy").
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      ...(request.systemPrompt ? { system: request.systemPrompt } : {}),
      messages: [{ role: "user", content: request.userPrompt }],
    });

    if (response.stop_reason === "refusal") {
      return {
        text: "",
        refused: true,
        refusalCategory: response.stop_details?.category ?? null,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        model: response.model,
      };
    }

    const textBlock = response.content.find((block) => block.type === "text");

    return {
      text: textBlock && textBlock.type === "text" ? textBlock.text : "",
      refused: false,
      refusalCategory: null,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      model: response.model,
    };
  }
}
