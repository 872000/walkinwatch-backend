import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
import type { CreateAppointmentDTO } from '@walkinwatch/common/types';
import type { Request, Response } from 'express';


import type { WalkInPriority } from "@walkinwatch/common/types";

import { WalkInRepository } from '@/repositories/walkInRepository';

import { ValidationError } from '../errors/validationError';
import type { AppointmentService } from '../services/appointmentService';

import { BaseController } from './baseController';

type AppointmentCreateBody = Partial<CreateAppointmentDTO> & {
  date?: string;
  timeSlot?: string;
};

const LEGACY_TIME_PATTERN = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i;

const parseLegacyTimeSlot = (timeSlot: string): { hours: number; minutes: number } => {
  const trimmed = timeSlot.trim();
  const match = LEGACY_TIME_PATTERN.exec(trimmed);

  if (!match) {
    throw new ValidationError('Invalid timeSlot format. Expected values like "14:30" or "2:30 PM".');
  }

  let hours = Number.parseInt(match[1] ?? '0', 10);
  const minutes = Number.parseInt(match[2] ?? '0', 10);
  const meridiem = match[3]?.toUpperCase();

  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) {
    throw new ValidationError('Invalid timeSlot format. Provide a valid hour/minute.');
  }

  if (meridiem) {
    if (hours < 1 || hours > 12) {
      throw new ValidationError('Invalid timeSlot hour for 12-hour clock.');
    }
    if (meridiem === 'PM' && hours !== 12) {
      hours += 12;
    }
    if (meridiem === 'AM' && hours === 12) {
      hours = 0;
    }
  } else if (hours > 23) {
    throw new ValidationError('Invalid timeSlot hour for 24-hour clock.');
  }

  return { hours, minutes };
};

const normalizeAppointmentCreateBody = (body: AppointmentCreateBody): CreateAppointmentDTO => {
  const { date, timeSlot, ...rest } = body;

  if (!rest.startTime && date && timeSlot) {
    const baseDate = new Date(date);
    if (Number.isNaN(baseDate.getTime())) {
      throw new ValidationError('Invalid date format. Provide a valid ISO-8601 date string.');
    }

    const { hours, minutes } = parseLegacyTimeSlot(timeSlot);
    const normalizedDate = new Date(Date.UTC(
      baseDate.getUTCFullYear(),
      baseDate.getUTCMonth(),
      baseDate.getUTCDate(),
      hours,
      minutes,
      0,
      0,
    ));

    return {
      ...rest,
      startTime: normalizedDate.toISOString(),
    } as CreateAppointmentDTO;
  }

  return rest as CreateAppointmentDTO;
};

export class AppointmentController extends BaseController {
  constructor(private appointmentService: AppointmentService) {
    super();
  }

  public async createAppointment(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const appointmentPayload = normalizeAppointmentCreateBody(req.body as AppointmentCreateBody);
      const appointment = await this.appointmentService.createAppointment(appointmentPayload, req.user);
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

      const clinicId = typeof req.query.clinicId === 'string' ? req.query.clinicId : undefined;
      const appointments = await this.appointmentService.getClinicAppointments(clinicId ?? DEFAULT_CLINIC_ID, req.user);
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

  public async checkInAndQueue(req: Request, res: Response) {
  try {
    const appointmentId = req.params.id;

    // 1. Load appointment
    const appointment = await this.appointmentService.getById(appointmentId, req.user!);

    if (!appointment) {
      return res.status(404).json({ message: "Appointment not found" });
    }

    // 2. Mark appointment as CHECKED_IN
    const checkedIn = await this.appointmentService.updateStatus(
  appointmentId,
  "CHECKED_IN",
  req.user!
);
    // 3. Build queue entry from appointment
    const queueEntryData = {
      clinicId: appointment.clinicId,
      patientName: appointment.patientName ?? "Appointment Patient",
      reason: appointment.reasonCode ?? "Appointment",
      priority: "STANDARD" as WalkInPriority,
      slotId: new Date(appointment.startTime).toISOString(),
      contactInfo: appointment.contactInfo ?? undefined,
      notes: appointment.notes,
      issuedBy: req.user?.email ?? "system",
    };
    // 4. Insert into walk-in queue as APPOINTMENT type
    // const walkInRepo = new WalkInRepository(this.appointmentService.db);
    const db = req.app.get("db");
    const walkInRepo = new WalkInRepository(db);

    const queueEntry = await walkInRepo.create({
  clinicId: queueEntryData.clinicId,
  patientName: queueEntryData.patientName,
  reason: queueEntryData.reason,
  priority: queueEntryData.priority,
  slotId: queueEntryData.slotId,
  contactInfo: queueEntryData.contactInfo ?? undefined,
  notes: queueEntryData.notes ?? undefined,
  issuedBy: req.user!.email ?? "system",   // REQUIRED by repository
});


// Add fields NOT part of CreateWalkInDTO
queueEntry.sourceType = "APPOINTMENT";
queueEntry.appointmentId = appointmentId;

    // 5. Broadcast websocket: QUEUE_ENTRY_CREATED
    req.app.get("websocketManager").broadcastToClinic(appointment.clinicId, {
      type: "QUEUE_ENTRY_CREATED",
      payload: queueEntry,
    });

    // 6. Response includes both appointment + queue entry
    return res.status(200).json({
      appointment: checkedIn,
      queueEntry,
    });

  } catch (err: any) {
    console.error("Check-in failed:", err);
    return res.status(500).json({ message: "Failed to check in", error: err.message });
  }
}

public async checkIn(req: Request, res: Response) {
  try {
    if (!req.user) {
      return this.sendUnauthorized(res);
    }

    const appointmentId = req.params.id;
    const result = await this.appointmentService.checkIn(
      appointmentId,
      req.user
    );

    return this.sendSuccess(res, result);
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
