import {
  Request,
  Response,
} from 'express';

import { AppointmentService } from '../services/appointmentService';
import { BaseController } from './baseController';

export class AppointmentController extends BaseController {
  constructor(private appointmentService: AppointmentService) {
    super();
  }

  public async createAppointment(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointment = await this.appointmentService.createAppointment(req.body, req.user);
      return this.sendSuccess(res, appointment, 201);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async getAppointments(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointments = await this.appointmentService.getUserAppointments(req.user.id, req.user);
      return this.sendSuccess(res, appointments);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async getAppointmentById(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointment = await this.appointmentService.getAppointmentById(req.params.id, req.user);
      
      if (!appointment) {
        return this.sendNotFound(res, 'Appointment not found');
      }

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async updateAppointment(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointment = await this.appointmentService.updateAppointment(
        req.params.id,
        req.body,
        req.user
      );

      if (!appointment) {
        return this.sendNotFound(res, 'Appointment not found');
      }

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async cancelAppointment(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointment = await this.appointmentService.cancelAppointment(req.params.id, req.user);

      if (!appointment) {
        return this.sendNotFound(res, 'Appointment not found');
      }

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async checkIn(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointment = await this.appointmentService.checkIn(req.params.id, req.user.id);

      if (!appointment) {
        return this.sendNotFound(res, 'Appointment not found');
      }

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async startService(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointment = await this.appointmentService.startService(req.params.id);

      if (!appointment) {
        return this.sendNotFound(res, 'Appointment not found');
      }

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async setWaitTime(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const waitTime = req.body.waitTime || 30;
      const appointment = await this.appointmentService.setWaitTime(req.params.id, waitTime, req.user, req.body.force);

      if (!appointment) {
        return this.sendNotFound(res, 'Appointment not found');
      }

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }
} 