import axios from 'axios';
import type { AxiosResponse } from 'axios';

import { envConfig } from '@/config/env';
import { resolveProfile } from '@/config/prompts';
import type {
  LLMChunk,
  LLMProvider,
  LLMRequest,
  LLMResponse,
} from '../types';

export class LocalOllamaProvider implements LLMProvider {
  public readonly name = 'local' as const;
  public readonly supportsStreaming = true;

  private get baseUrl(): string {
    return envConfig.llm.local.baseUrl;
  }

  private get model(): string {
    return envConfig.llm.local.model;
  }

  public async health(): Promise<{ ok: boolean; message?: string }> {
    try {
      await axios.get(`${this.baseUrl}/api/tags`, { timeout: 2_000 });
      return { ok: true, message: 'ok' };
    } catch (error) {
      return { ok: false, message: `Local LLM not reachable at ${this.baseUrl}` };
    }
  }

  public async listModels(): Promise<string[]> {
    try {
      const { data } = await axios.get(`${this.baseUrl}/api/tags`, { timeout: 5_000 });
      return (data?.models ?? []).map((model: { name?: string }) => model.name).filter(Boolean);
    } catch {
      return [];
    }
  }

  private buildPayload(request: LLMRequest) {
    const profile = resolveProfile(request.profile ?? envConfig.llm.defaultProfile);
    const responseType = request.responseType ?? profile.responseType;

    const messages = [
      ...(profile.system ? [{ role: 'system', content: profile.system }] : []),
      ...request.messages,
    ];

    return {
      model: request.model ?? this.model,
      messages,
      stream: Boolean(request.stream),
      options: {
        temperature: request.temperature ?? 0.3,
        top_p: request.topP ?? 0.95,
        num_predict: request.maxTokens ?? 1_024,
        format: responseType === 'json' ? 'json' : undefined,
      },
    };
  }

  public async chat(request: LLMRequest, signal?: AbortSignal): Promise<LLMResponse> {
    const payload = { ...this.buildPayload(request), stream: false };

    const { data } = await axios.post(`${this.baseUrl}/api/chat`, payload, {
      timeout: 60_000,
      signal,
    });

    const content = data?.message?.content ?? data?.content ?? '';

    return {
      content: content,
      finishReason: data?.done ? 'stop' : undefined,
      usage: {
        provider: this.name,
        model: payload.model,
      },
    };
  }

  public async *stream(request: LLMRequest, signal?: AbortSignal): AsyncGenerator<LLMChunk> {
    const payload = { ...this.buildPayload(request), stream: true };

    const response: AxiosResponse<NodeJS.ReadableStream> = await axios.post(
      `${this.baseUrl}/api/chat`,
      payload,
      {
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
        try {
          const json = JSON.parse(line);
          const token = json?.message?.content ?? json?.content;
          if (token) {
            yield {
              type: 'content',
              data: token,
              index: index++,
            };
          }
          if (json?.done) {
            yield { type: 'end', data: '', index };
            return;
          }
        } catch {
          /* ignore non-JSON noise */
        }
      }
    }
  }
}
