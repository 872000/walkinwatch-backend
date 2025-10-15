import { Router } from 'express';


import { WaitTimeController } from '../controllers/waitTimeController';
import { authMiddleware } from '../middleware/authMiddleware';
import type { WaitTimeService } from '../services/waitTimeService';

import type AuthService from '@/services/authService';

export class WaitTimeRoutes {
  private router: Router;
  private waitTimeController: WaitTimeController;

  constructor(waitTimeService: WaitTimeService, authService: AuthService) {
    this.router = Router();
    this.waitTimeController = new WaitTimeController(waitTimeService);
    this.initializeRoutes(authService);
  }

  private initializeRoutes(authService: AuthService): void {
    this.router.use(authMiddleware(authService));

    this.router.get('/:clinicId', this.waitTimeController.getSnapshot.bind(this.waitTimeController));
    this.router.put('/:clinicId', this.waitTimeController.updateSnapshot.bind(this.waitTimeController));
  }

  public getRouter(): Router {
    return this.router;
  }
}
