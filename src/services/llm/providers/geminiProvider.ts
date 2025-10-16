import axios from 'axios';

import type { LLMProvider, LLMRequest, LLMResponse } from '../types';

import { envConfig } from '@/config/env';
import { resolveProfile } from '@/config/prompts';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

export class GeminiProvider implements LLMProvider {
  public readonly name = 'gemini' as const;
  public readonly supportsStreaming = false;

  private get apiKey(): string {
    return envConfig.llm.gemini.apiKey;
  }

  private get model(): string {
    return envConfig.llm.gemini.model;
  }

  public async health(): Promise<{ ok: boolean; message?: string }> {
    if (!this.apiKey) {
      return { ok: false, message: 'GEMINI_API_KEY not configured' };
    }
    return { ok: true, message: 'ok' };
  }

  public async listModels(): Promise<string[]> {
    return [this.model];
  }

  public async chat(request: LLMRequest, signal?: AbortSignal): Promise<LLMResponse> {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY not configured');
    }

    const profile = resolveProfile(request.profile ?? envConfig.llm.defaultProfile);
    const responseMimeType = request.responseType ?? profile.responseType;

    const url = `${GEMINI_BASE_URL}/models/${encodeURIComponent(request.model ?? this.model)}:generateContent?key=${this.apiKey}`;

    const contents = request.messages
      .filter(message => message.role !== 'system')
      .map(message => ({
        role: message.role,
        parts: [{ text: message.content }],
      }));

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: request.temperature ?? 0.3,
        topP: request.topP ?? 0.95,
        maxOutputTokens: request.maxTokens ?? 2048,
        responseMimeType: responseMimeType === 'json' ? 'application/json' : 'text/plain',
      },
    };

    if (profile.system) {
      body.systemInstruction = {
        parts: [{ text: profile.system }],
      };
    }

    if (responseMimeType === 'json') {
      body.generationConfig = {
        ...(body.generationConfig as Record<string, unknown>),
        responseMimeType: 'application/json',
      };
      if (request.jsonSchema ?? profile.jsonSchema) {
        body.toolConfig = {
          functionCallingConfig: {
            mode: 'ANY',
          },
        };
      }
    }

    const { data } = await axios.post(url, body, { signal, timeout: 30_000 });

    const candidate = data?.candidates?.[0];
    const text = candidate?.content?.parts?.map((part: { text?: string }) => part.text ?? '').join('') ?? '';

    return {
      content: text,
      usage: {
        provider: this.name,
        model: request.model ?? this.model,
      },
      finishReason: candidate?.finishReason,
    };
  }
}
