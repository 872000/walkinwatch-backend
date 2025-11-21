import { Router } from 'express';

import type { ClinicController } from '../controllers/clinicController';
import { authMiddleware } from '../middleware/authMiddleware';

import type AuthService from '@/services/authService';

export class ClinicRoutes {
  private router: Router;

  constructor(private clinicController: ClinicController, private authService: AuthService) {
    this.router = Router();
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    //this.router.use(authMiddleware(this.authService));
    this.router.get('/', this.clinicController.listClinics.bind(this.clinicController));
  }

  public getRouter(): Router {
    return this.router;
  }
}
