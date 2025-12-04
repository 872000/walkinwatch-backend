import { Router } from 'express';

import type { ClinicController } from '../controllers/clinicController';
import { authMiddleware, checkPermissions } from '../middleware/authMiddleware';
import { clinicSchemas, validate } from '../middleware/validation';
import type AuthService from '../services/authService';

/**
 * @swagger
 * tags:
 *   name: Clinics
 *   description: Clinic directory and registration
 *
 * /api/clinics:
 *   get:
 *     tags: [Clinics]
 *     summary: List active clinics
 *     responses:
 *       200:
 *         description: Array of active clinics
 *   post:
 *     tags: [Clinics]
 *     summary: Register a new clinic (admin)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, name, timezone, metadata]
 *             properties:
 *               code:
 *                 type: string
 *               name:
 *                 type: string
 *               timezone:
 *                 type: string
 *               metadata:
 *                 type: object
 *                 properties:
 *                   location:
 *                     type: object
 *                     properties:
 *                       latitude:
 *                         type: number
 *                       longitude:
 *                         type: number
 *     responses:
 *       201:
 *         description: Clinic created
 *       400:
 *         description: Invalid input
 *       409:
 *         description: Clinic code already exists
 */
export class ClinicRoutes {
  private router: Router;

  constructor(private clinicController: ClinicController, private authService: AuthService) {
    this.router = Router();
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    //this.router.use(authMiddleware(this.authService));
    this.router.get('/', this.clinicController.listClinics.bind(this.clinicController));
    this.router.post(
      '/',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      validate(clinicSchemas.create),
      this.clinicController.createClinic.bind(this.clinicController),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
