// src/routes/appointmentRoutes.ts
import type { AppointmentStatus } from '@walkinwatch/common/types';
import type { Request, Response } from 'express';
import { Router } from 'express';

import { AppointmentController } from '../controllers/appointmentController';
import { authMiddleware } from '../middleware/authMiddleware';
import { appointmentSchemas, validate } from '../middleware/validation';
import type { AppointmentService } from '../services/appointmentService';

import type AuthService from '@/services/authService';

/**
 * Swagger docs...
 * (unchanged, omitted here for brevity)
 * The full Swagger block you had remains as-is in your file.
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     CreateAppointmentDTO:
 *       type: object
 *       required:
 *         - clinicId
 *         - startTime
 *       properties:
 *         clinicId:
 *           type: string
 *           example: "clinic-123"
 *         startTime:
 *           type: string
 *           format: date-time
 *           example: "2024-12-17T14:30:00Z"
 *         patientId:
 *           type: string
 *           nullable: true
 *           description: Optional patient identifier; defaults to authenticated user
 *         providerId:
 *           type: string
 *           nullable: true
 *         reasonCode:
 *           type: string
 *           nullable: true
 *         notes:
 *           type: string
 *           nullable: true
 *         durationMinutes:
 *           type: integer
 *           example: 30
 *         contactInfo:
 *           type: string
 *           nullable: true
 *     AppointmentDTO:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         clinicId:
 *           type: string
 *         createdBy:
 *           type: string
 *         patientId:
 *           type: string
 *           nullable: true
 *         startTime:
 *           type: string
 *           format: date-time
 *         status:
 *           type: string
 *           enum: [SCHEDULED, CHECKED_IN, IN_SESSION, COMPLETED, CANCELLED, NO_SHOW]
 *         durationMinutes:
 *           type: integer
 *         waitTime:
 *           type: integer
 *         providerId:
 *           type: string
 *           nullable: true
 *         reasonCode:
 *           type: string
 *           nullable: true
 *         notes:
 *           type: string
 *           nullable: true
 *         contactInfo:
 *           type: string
 *           nullable: true
 *         checkInTime:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         serviceStartTime:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         patientName:
 *           type: string
 *           nullable: true
 *         providerName:
 *           type: string
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

// (keep all your existing swagger blocks for endpoints here – unchanged)

/**
 * Routes wrapper used by app.ts
 */
export class AppointmentRoutes {
  private router: Router;
  private appointmentController: AppointmentController;
  private authService: AuthService;

  constructor(appointmentService: AppointmentService, authService: AuthService) {
    this.router = Router();
    this.authService = authService;
    this.appointmentController = new AppointmentController(appointmentService);
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.use(authMiddleware(this.authService));

    const withStatus = (status: AppointmentStatus) => (req: Request, res: Response) => {
      req.body = { ...(req.body || {}), status };
      return this.appointmentController.updateStatus(req, res);
    };

    this.router.post(
      '/',
      validate(appointmentSchemas.create),
      this.appointmentController.createAppointment.bind(this.appointmentController),
    );
    this.router.get(
      '/',
      validate(appointmentSchemas.list),
      this.appointmentController.getAppointments.bind(this.appointmentController),
    );
    this.router.get(
      '/:id',
      validate(appointmentSchemas.getById),
      this.appointmentController.getAppointmentById.bind(this.appointmentController),
    );
    this.router.put(
      '/:id',
      validate(appointmentSchemas.update),
      this.appointmentController.updateAppointment.bind(this.appointmentController),
    );
    this.router.patch(
      '/:id/status',
      validate(appointmentSchemas.statusUpdate),
      this.appointmentController.updateStatus.bind(this.appointmentController),
    );

    // CHECK-IN → Create unified queue entry (WalkInDocument)
    this.router.post(
      '/:id/check-in',
      validate(appointmentSchemas.getById),
      this.appointmentController.checkIn.bind(this.appointmentController),
    );

    this.router.post(
      '/:id/start-service',
      validate(appointmentSchemas.getById),
      withStatus('IN_SESSION'),
    );
    this.router.post(
      '/:id/complete',
      validate(appointmentSchemas.getById),
      withStatus('COMPLETED'),
    );
    this.router.post(
      '/:id/cancel',
      validate(appointmentSchemas.getById),
      withStatus('CANCELLED'),
    );
    this.router.post(
      '/:id/set-wait-time',
      validate(appointmentSchemas.setWaitTime),
      this.appointmentController.setWaitTime.bind(this.appointmentController),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
