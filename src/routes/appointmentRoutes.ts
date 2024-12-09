import { Router } from 'express';

import AuthService from '@/services/authService';

import { AppointmentController } from '../controllers/appointmentController';
import { authMiddleware } from '../middleware/authMiddleware';
import { AppointmentService } from '../services/appointmentService';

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
    // All appointment routes require authentication
    this.router.use(authMiddleware(this.authService));

    this.router.post('/', this.appointmentController.createAppointment.bind(this.appointmentController));
    this.router.get('/', this.appointmentController.getAppointments.bind(this.appointmentController));
    this.router.get('/:id', this.appointmentController.getAppointmentById.bind(this.appointmentController));
    this.router.put('/:id', this.appointmentController.updateAppointment.bind(this.appointmentController));
    this.router.delete('/:id', this.appointmentController.cancelAppointment.bind(this.appointmentController));
  }

  public getRouter(): Router {
    return this.router;
  }
} 