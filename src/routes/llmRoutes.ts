import { Router } from 'express';

import { authMiddleware } from '@/middleware/authMiddleware';
import { apiRateLimiter } from '@/middleware/security';
import type AuthService from '@/services/authService';
import type { LLMService } from '@/services/llm/llmService';
import { LlmController } from '@/controllers/llmController';
import type { LlmLogRepository } from '@/repositories/llmLogRepository';

export class LlmRoutes {
  private readonly router: Router;

  private readonly controller: LlmController;

  constructor(
    llmService: LLMService,
    llmLogRepository: LlmLogRepository,
    authService: AuthService,
  ) {
    this.router = Router();
    this.controller = new LlmController(llmService, llmLogRepository);
    this.initializeRoutes(authService);
  }

  private initializeRoutes(authService: AuthService) {
    /**
     * @swagger
     * /api/llm/health:
     *   get:
     *     tags: [LLM]
     *     summary: Health status for configured LLM providers
     *     responses:
     *       200:
     *         description: Provider health status
     *       428:
     *         description: Local provider not ready with remediation steps
     */
    this.router.get('/health', this.controller.health);

    this.router.use(authMiddleware(authService));

    /**
     * @swagger
     * /api/llm/models:
     *   get:
     *     tags: [LLM]
     *     summary: List models available for the active provider
     *     parameters:
     *       - in: query
     *         name: provider
     *         schema:
     *           type: string
     *           enum: [gemini, openai, local]
     *     responses:
     *       200:
     *         description: List of models
     */
    this.router.get('/models', this.controller.models);

    /**
     * @swagger
     * /api/llm/chat:
     *   post:
     *     tags: [LLM]
     *     summary: Execute a chat completion request
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [messages]
     *             properties:
     *               provider:
     *                 type: string
     *                 enum: [gemini, openai, local]
     *               profile:
     *                 type: string
     *               responseType:
     *                 type: string
     *                 enum: [text, json]
     *               stream:
     *                 type: boolean
     *               messages:
     *                 type: array
     *                 items:
     *                   type: object
     *                   required: [role, content]
     *                   properties:
     *                     role:
     *                       type: string
     *                       enum: [system, user, assistant]
     *                     content:
     *                       type: string
     *     responses:
     *       200:
     *         description: Chat response payload
     *       400:
     *         description: Validation error
     *       429:
     *         description: Rate limited
     */
    this.router.post('/chat', apiRateLimiter, this.controller.chat);
  }

  public getRouter(): Router {
    return this.router;
  }
}
