export interface AiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
  };
}

export interface IAiProvider {
  chat(messages: AiMessage[]): Promise<AiResponse>;
  getName(): string;
}

export const AI_PROVIDER_TOKEN = 'AI_PROVIDER';
