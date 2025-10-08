import {
  Request,
  Response,
} from 'express';

import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';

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

      const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
      const appointments = await this.appointmentService.getClinicAppointments(clinicId);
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

      const appointment = await this.appointmentService.getById(req.params.id, req.user);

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
        req.user,
      );

      if (!appointment) {
        return this.sendNotFound(res, 'Appointment not found');
      }

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async updateStatus(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointment = await this.appointmentService.updateStatus(
        req.params.id,
        req.body.status,
        req.user,
      );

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

      const appointment = await this.appointmentService.setWaitTime(
        req.params.id,
        Number(req.body.waitTime ?? 0),
        req.user,
      );

      if (!appointment) {
        return this.sendNotFound(res, 'Appointment not found');
      }

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }
}
