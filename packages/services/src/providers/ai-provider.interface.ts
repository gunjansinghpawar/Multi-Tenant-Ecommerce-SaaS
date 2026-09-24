export interface AIGenerateParams {
  prompt: string;
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface AIGenerateResult {
  text: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Common abstraction for AI Providers (OpenAI, Anthropic, Gemini, etc.)
 */
export interface AIProvider {
  readonly code: string;

  /**
   * Generate text (e.g. product descriptions, marketing copy)
   */
  generateText(params: AIGenerateParams): Promise<AIGenerateResult>;

  /**
   * Generate an image for products or marketing
   */
  generateImage?(prompt: string, size?: string): Promise<string>;
}
