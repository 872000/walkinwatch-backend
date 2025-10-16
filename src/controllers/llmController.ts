import type { Request, Response } from 'express';
import { z } from 'zod';

import { BaseController } from './baseController';

import { envConfig } from '@/config/env';
import type { LlmLogRepository } from '@/repositories/llmLogRepository';
import type { LLMService } from '@/services/llm/llmService';

const ChatSchema = z.object({
  provider: z.enum(['gemini', 'openai', 'local']).optional(),
  profile: z.string().min(1).optional(),
  responseType: z.enum(['text', 'json']).optional(),
  model: z.string().min(1).optional(),
  temperature: z.number().min(0).max(2).optional(),
  topP: z.number().min(0).max(1).optional(),
  maxTokens: z.number().min(1).max(32_768).optional(),
  stream: z.boolean().optional(),
  jsonSchema: z.record(z.string(), z.any()).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']),
        content: z.string(),
      }),
    )
    .min(1),
});

const providerQuerySchema = z
  .object({ provider: z.enum(['gemini', 'openai', 'local']).optional() })
  .optional();

export class LlmController extends BaseController {
  constructor(
    private readonly service: LLMService,
    private readonly logs: LlmLogRepository,
  ) {
    super();
  }

  public health = async (_req: Request, res: Response): Promise<Response> => {
    try {
      const health = await this.service.health();
      const local = health.find(entry => entry.provider === 'local');

      if (local && !local.ok) {
        return res.status(428).json({
          code: 'LOCAL_LLM_NOT_READY',
          message: `${local.message}. To start a local model:\n1) Install Ollama: https://ollama.com\n2) Run: 'ollama serve'\n3) Pull a model: 'ollama pull ${envConfig.llm.local.model}'`,
          health,
        });
      }

      return this.sendSuccess(res, { health });
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  };

  public models = async (req: Request, res: Response): Promise<Response> => {
    try {
      const parsed = providerQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return this.sendBadRequest(res, 'Invalid provider query parameter');
      }

      const models = await this.service.listModels(parsed.data?.provider);
      return this.sendSuccess(res, { models });
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  };

  public chat = async (req: Request, res: Response): Promise<Response | void> => {
    const parsed = ChatSchema.safeParse(req.body);

    if (!parsed.success) {
      return this.sendBadRequest(res, 'Invalid payload');
    }

    const dto = parsed.data;

    // SSE streaming when requested
    if (dto.stream || req.headers.accept === 'text/event-stream') {
      const controller = new AbortController();
      req.on('close', () => controller.abort());

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      try {
        for await (const chunk of this.service.stream(dto, controller.signal)) {
          res.write(`data: ${JSON.stringify(chunk)}\n\n`);
        }
        res.end();
      } catch (error) {
        res.write(`data: ${JSON.stringify({ type: 'error', data: (error as Error).message })}\n\n`);
        res.end();
      }

      return;
    }

    try {
      const response = await this.service.chat(dto);

      void this.logs.insert({
        userId: req.user?.id,
        provider: response.usage?.provider ?? 'unknown',
        model: response.usage?.model,
        profile: dto.profile,
        request: {
          messagesCount: dto.messages.length,
          responseType: dto.responseType ?? 'text',
          options: {
            temperature: dto.temperature,
            topP: dto.topP,
            maxTokens: dto.maxTokens,
          },
        },
        response: {
          finishReason: response.finishReason,
          usage: response.usage ? { ...response.usage } : {},
        },
      }).catch(() => undefined);

      return this.sendSuccess(res, response);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  };
}
