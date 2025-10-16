
import { GeminiProvider } from './providers/geminiProvider';
import { LocalOllamaProvider } from './providers/localOllamaProvider';
import { OpenAIProvider } from './providers/openaiProvider';
import type {
  LLMChunk,
  LLMProvider,
  LLMProviderName,
  LLMRequest,
  LLMResponse,
} from './types';

import { envConfig } from '@/config/env';
import { resolveProfile } from '@/config/prompts';

const PROVIDER_ORDER: LLMProviderName[] = ['gemini', 'openai', 'local'];

export class LLMService {
  private readonly providers: Record<LLMProviderName, LLMProvider> = {
    gemini: new GeminiProvider(),
    openai: new OpenAIProvider(),
    local: new LocalOllamaProvider(),
  };

  private readonly order: LLMProviderName[];

  constructor(private readonly allowFallback = envConfig.llm.allowFallback) {
    const preferred = envConfig.llm.provider;
    this.order = [preferred, ...PROVIDER_ORDER.filter(provider => provider !== preferred)];
  }

  public async health() {
    const checks = await Promise.all(this.order.map(name => this.providers[name].health()));
    return this.order.map((provider, index) => ({ provider, ...checks[index] }));
  }

  public async listModels(provider?: LLMProviderName) {
    if (provider) {
      return (await this.providers[provider].listModels?.()) ?? [];
    }

    const all = await Promise.all(
      this.order.map(async providerName => (await this.providers[providerName].listModels?.()) ?? []),
    );

    return Array.from(new Set(all.flat()));
  }

  private selectChain(requested?: LLMProviderName): LLMProvider[] {
    const primary = requested ?? envConfig.llm.provider;
    const chain = [primary, ...this.order.filter(name => name !== primary)];
    return (this.allowFallback ? chain : [primary]).map(name => this.providers[name]);
  }

  private withProfileDefaults(request: LLMRequest): LLMRequest {
    const profileName = request.profile ?? envConfig.llm.defaultProfile;
    const profile = resolveProfile(profileName);

    return {
      ...request,
      profile: profileName,
      responseType: request.responseType ?? profile.responseType,
      jsonSchema: request.jsonSchema ?? profile.jsonSchema,
    };
  }

  public async chat(request: LLMRequest, signal?: AbortSignal): Promise<LLMResponse> {
    const enriched = this.withProfileDefaults(request);
    const providers = this.selectChain(enriched.provider);

    let lastError: unknown;

    for (const provider of providers) {
      try {
        const response = await provider.chat(enriched, signal);
        response.usage = {
          ...(response.usage ?? {}),
          provider: provider.name,
        };
        return response;
      } catch (error) {
        lastError = error;
        if (!this.allowFallback) {
          break;
        }
      }
    }

    throw lastError instanceof Error ? lastError : new Error('All configured LLM providers failed');
  }

  public async *stream(request: LLMRequest, signal?: AbortSignal): AsyncGenerator<LLMChunk> {
    const enriched = this.withProfileDefaults({ ...request, stream: true });
    const providers = this.selectChain(enriched.provider);

    let lastError: unknown;

    for (const provider of providers) {
      try {
        if (!provider.supportsStreaming || !provider.stream) {
          const response = await provider.chat(enriched, signal);
          yield { type: 'content', data: response.content };
          yield { type: 'end', data: '' };
          return;
        }

        for await (const chunk of provider.stream(enriched, signal)) {
          yield chunk;
        }
        return;
      } catch (error) {
        lastError = error;
        if (!this.allowFallback) {
          break;
        }
      }
    }

    throw lastError instanceof Error ? lastError : new Error('All configured LLM providers failed');
  }
}
