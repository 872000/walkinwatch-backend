import { Router } from 'express';

import type { DevtoolsController } from '@/controllers/devtoolsController';

export class DevtoolsRoutes {
  private readonly router: Router;

  constructor(private readonly controller: DevtoolsController) {
    this.router = Router();
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    /**
     * @swagger
     * tags:
     *   name: Devtools
     *   description: Local development utilities
     */

    /**
     * @swagger
     * /api/devtools/session:
     *   post:
     *     tags: [Devtools]
     *     summary: Mint a development session token
     *     description: Generates a signed session cookie and bearer token for quick testing in non-production environments.
     *     requestBody:
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               email:
     *                 type: string
     *                 format: email
     *                 description: Overrides the default devtools user email
     *               name:
     *                 type: string
     *                 description: Optional display name override for the devtools user
     *               roles:
     *                 type: array
     *                 description: Optional role overrides; values are normalized to uppercase
     *                 items:
     *                   type: string
     *               isAdmin:
     *                 type: boolean
     *                 description: Toggle admin privileges for the generated session
     *     responses:
     *       201:
     *         description: Session created successfully
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 status:
     *                   type: string
     *                   example: success
     *                 data:
     *                   type: object
     *                   properties:
     *                     token:
     *                       type: string
     *                       description: Bearer token for Authorization header usage
     *                     user:
     *                       type: object
     *                       properties:
     *                         id:
     *                           type: string
     *                         email:
     *                           type: string
     *                         name:
     *                           type: string
     *                         roles:
     *                           type: array
     *                           items:
     *                             type: string
     *                         isAdmin:
     *                           type: boolean
     *       404:
     *         description: Devtools disabled
     */
    this.router.post('/session', this.controller.createSession);
  }

  public getRouter(): Router {
    return this.router;
  }
}
