import type { AppointmentStatus } from '@walkinwatch/common/types';
import type { Request, Response } from 'express';
import { Router } from 'express';

import { AppointmentController } from '../controllers/appointmentController';
import { authMiddleware } from '../middleware/authMiddleware';
import { appointmentSchemas, validate } from '../middleware/validation';
import type { AppointmentService } from '../services/appointmentService';

import type AuthService from '@/services/authService';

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

/**
 * @swagger
 * /api/appointments:
 *   post:
 *     summary: Create a new appointment
 *     tags: [Appointments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateAppointmentDTO'
 *     responses:
 *       201:
 *         description: Appointment created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AppointmentDTO'
 *       400:
 *         description: Invalid input
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 * 
 *   get:
 *     summary: Get all appointments
 *     tags: [Appointments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of appointments
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/AppointmentDTO'
 *
 * /api/appointments/{id}:
 *   get:
 *     summary: Get appointment by ID
 *     tags: [Appointments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Appointment found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AppointmentDTO'
 *       404:
 *         description: Appointment not found
 *
 *   put:
 *     summary: Update appointment
 *     tags: [Appointments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateAppointmentDTO'
 *     responses:
 *       200:
 *         description: Appointment updated successfully
 *
 *   delete:
 *     summary: Cancel appointment
 *     tags: [Appointments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Appointment cancelled successfully
 */

/**
 * @swagger
 * /api/appointments/{id}/check-in:
 *   post:
 *     summary: Check in for an appointment
 *     tags: [Appointments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Appointment ID
 *     responses:
 *       200:
 *         description: Successfully checked in
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AppointmentDTO'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Appointment not found
 *       500:
 *         description: Server error
 * 
 * /api/appointments/{id}/start-service:
 *   post:
 *     summary: Start service for an appointment
 *     tags: [Appointments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Appointment ID
 *     responses:
 *       200:
 *         description: Service started successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AppointmentDTO'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Appointment not found
 *       500:
 *         description: Server error
 */

/**
 * @swagger
 * /api/appointments/{id}/set-wait-time:
 *   post:
 *     summary: Set wait time for an appointment
 *     tags: [Appointments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Appointment ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               waitTime:
 *                 type: number
 *                 description: Wait time in minutes
 *                 default: 30
 *               force:
 *                 type: boolean
 *                 description: Force set wait time
 *                 default: false
 *     responses:
 *       200:
 *         description: Wait time set successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AppointmentDTO'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin only
 *       404:
 *         description: Appointment not found
 *       500:
 *         description: Server error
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
    /**
     * CHECK-IN → Create unified queue entry (WalkInDocument)
     */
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
