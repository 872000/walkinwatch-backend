export type LLMProviderName = 'gemini' | 'openai' | 'local';

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface LLMRequest {
  messages: ChatMessage[];
  provider?: LLMProviderName;
  profile?: string;
  responseType?: 'text' | 'json';
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  stream?: boolean;
  model?: string;
  jsonSchema?: Record<string, unknown>;
}

export interface LLMUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  provider?: LLMProviderName;
  model?: string;
}

export interface LLMResponse {
  content: string;
  usage?: LLMUsage;
  finishReason?: string;
}

export type LLMChunkType = 'content' | 'meta' | 'end' | 'error';

export interface LLMChunk {
  type: LLMChunkType;
  data: string;
  index?: number;
}

export interface LLMProvider {
  name: LLMProviderName;
  supportsStreaming: boolean;
  chat(request: LLMRequest, signal?: AbortSignal): Promise<LLMResponse>;
  stream?(request: LLMRequest, signal?: AbortSignal): AsyncGenerator<LLMChunk>;
  health(): Promise<{ ok: boolean; message?: string }>;
  listModels?(): Promise<string[]>;
}
