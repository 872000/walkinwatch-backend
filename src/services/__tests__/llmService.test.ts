import axios from 'axios';

import { envConfig } from '@/config/env';
import { LLMService } from '@/services/llm/llmService';

jest.mock('axios');

const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('LLMService', () => {
  beforeEach(() => {
    mockedAxios.post.mockReset();
    envConfig.llm.provider = 'openai';
    envConfig.llm.allowFallback = true;
    envConfig.llm.defaultProfile = 'default';
    envConfig.llm.openai.apiKey = 'test-key';
    envConfig.llm.openai.baseUrl = 'https://api.openai.com/v1';
    envConfig.llm.openai.model = 'test-model';
    envConfig.llm.gemini.apiKey = ''; // force fallback when selected
    envConfig.llm.local.baseUrl = 'http://127.0.0.1:11434';
    envConfig.llm.local.model = 'local-model';
  });

  it('uses default provider and returns content', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: {
        choices: [
          {
            message: { content: 'Hello world' },
            finish_reason: 'stop',
          },
        ],
        usage: {
          prompt_tokens: 5,
          completion_tokens: 7,
          total_tokens: 12,
        },
      },
    } as any);

    const service = new LLMService();
    const response = await service.chat({
      messages: [{ role: 'user', content: 'Hi' }],
    });

    expect(response.content).toBe('Hello world');
    expect(response.usage?.provider).toBe('openai');
    expect(mockedAxios.post).toHaveBeenCalledWith(
      'https://api.openai.com/v1/chat/completions',
      expect.objectContaining({ model: 'test-model' }),
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-key' }) }),
    );
  });

  it('falls back when the preferred provider fails', async () => {
    envConfig.llm.provider = 'gemini';
    envConfig.llm.gemini.apiKey = ''; // preferred provider missing key
    envConfig.llm.openai.apiKey = 'fallback-key';

    mockedAxios.post.mockResolvedValueOnce({
      data: {
        choices: [{ message: { content: 'Fallback response' } }],
        usage: {},
      },
    } as any);

    const service = new LLMService();
    const response = await service.chat({
      messages: [{ role: 'user', content: 'Test' }],
    });

    expect(response.content).toBe('Fallback response');
    expect(response.usage?.provider).toBe('openai');
  });
});
