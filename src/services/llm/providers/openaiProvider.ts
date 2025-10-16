import axios from 'axios';
import type { AxiosResponse } from 'axios';

import type {
  LLMChunk,
  LLMProvider,
  LLMRequest,
  LLMResponse,
} from '../types';

import { envConfig } from '@/config/env';
import { resolveProfile } from '@/config/prompts';

export class OpenAIProvider implements LLMProvider {
  public readonly name = 'openai' as const;
  public readonly supportsStreaming = true;

  private get apiKey(): string {
    return envConfig.llm.openai.apiKey;
  }

  private get baseUrl(): string {
    return envConfig.llm.openai.baseUrl;
  }

  private get model(): string {
    return envConfig.llm.openai.model;
  }

  public async health(): Promise<{ ok: boolean; message?: string }> {
    if (!this.apiKey) {
      return { ok: false, message: 'OPENAI_API_KEY not configured' };
    }
    return { ok: true, message: 'ok' };
  }

  public async listModels(): Promise<string[]> {
    return [this.model];
  }

  private buildPayload(request: LLMRequest) {
    const profile = resolveProfile(request.profile ?? envConfig.llm.defaultProfile);
    const systemMessages = profile.system
      ? [{ role: 'system', content: profile.system }]
      : [];

    const messages = [...systemMessages, ...request.messages];

    const payload: Record<string, unknown> = {
      model: request.model ?? this.model,
      messages,
      temperature: request.temperature ?? 0.3,
      top_p: request.topP ?? 0.95,
      max_tokens: request.maxTokens ?? 2048,
    };

    const responseType = request.responseType ?? profile.responseType;
    if (responseType === 'json') {
      payload.response_format = { type: 'json_object' };
    }

    return payload;
  }

  public async chat(request: LLMRequest, signal?: AbortSignal): Promise<LLMResponse> {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    const payload = this.buildPayload(request);

    const { data } = await axios.post(
      `${this.baseUrl}/chat/completions`,
      payload,
      {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        timeout: 30_000,
        signal,
      },
    );

    const choice = data?.choices?.[0];

    return {
      content: choice?.message?.content ?? '',
      finishReason: choice?.finish_reason,
      usage: {
        provider: this.name,
        model: payload.model as string,
        promptTokens: data?.usage?.prompt_tokens,
        completionTokens: data?.usage?.completion_tokens,
        totalTokens: data?.usage?.total_tokens,
      },
    };
  }

  public async *stream(request: LLMRequest, signal?: AbortSignal): AsyncGenerator<LLMChunk> {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    const payload = {
      ...this.buildPayload(request),
      stream: true,
    };

    const response: AxiosResponse<NodeJS.ReadableStream> = await axios.post(
      `${this.baseUrl}/chat/completions`,
      payload,
      {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        responseType: 'stream',
        timeout: 0,
        signal,
      },
    );

    let index = 0;
    const stream = response.data;

    for await (const chunk of stream) {
      const lines = chunk.toString('utf8').split('\n').filter(Boolean);
      for (const line of lines) {
        if (!line.startsWith('data:')) {
          continue;
        }
        const payloadLine = line.replace(/^data:\s*/, '');
        if (payloadLine === '[DONE]') {
          yield { type: 'end', data: '', index };
          return;
        }

        try {
          const json = JSON.parse(payloadLine);
          const token = json?.choices?.[0]?.delta?.content;
          if (token) {
            yield {
              type: 'content',
              data: token,
              index: index++,
            };
          }
        } catch {
          /* swallow malformed chunks */
        }
      }
    }
  }
}
