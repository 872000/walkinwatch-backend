// src/routes/walkInRoutes.ts

import { Router } from 'express';
import { WalkInController } from '../controllers/walkInController';
import { authMiddleware } from '../middleware/authMiddleware';
import type { WalkInService } from '../services/walkInService';
import type AuthService from '../services/authService';

export class WalkInRoutes {
  private router: Router;
  private walkInController: WalkInController;

  constructor(walkInService: WalkInService, authService: AuthService) {
    this.router = Router();
    this.walkInController = new WalkInController(walkInService);
    this.initializeRoutes(authService);
  }

  private initializeRoutes(authService: AuthService): void {
    // Authentication middleware
    this.router.use(authMiddleware(authService));

    // REST API routes
    this.router.get('/', this.walkInController.list.bind(this.walkInController));
    this.router.post('/', this.walkInController.create.bind(this.walkInController));
    this.router.patch('/:id', this.walkInController.update.bind(this.walkInController));
    this.router.delete('/:id', this.walkInController.remove.bind(this.walkInController));
    this.router.post('/next', this.walkInController.callNext.bind(this.walkInController));
  }

  public getRouter(): Router {
    return this.router;
  }
}
