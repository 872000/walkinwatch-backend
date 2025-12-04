// import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
// import type { CreateAppointmentDTO } from '@walkinwatch/common/types';
// import type { Request, Response } from 'express';
// import { ValidationError } from '../errors/validationError';
// import type { AppointmentService } from '../services/appointmentService';

// import { BaseController } from './baseController';

// type AppointmentCreateBody = Partial<CreateAppointmentDTO> & {
//   date?: string;
//   timeSlot?: string;
// };
// const LEGACY_TIME_PATTERN = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i;

// const parseLegacyTimeSlot = (timeSlot: string): { hours: number; minutes: number } => {
//   const trimmed = timeSlot.trim();
//   const match = LEGACY_TIME_PATTERN.exec(trimmed);

//   if (!match) {
//     throw new ValidationError('Invalid timeSlot format. Expected values like "14:30" or "2:30 PM".');
//   }

//   let hours = Number.parseInt(match[1] ?? '0', 10);
//   const minutes = Number.parseInt(match[2] ?? '0', 10);
//   const meridiem = match[3]?.toUpperCase();

//   if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) {
//     throw new ValidationError('Invalid timeSlot format. Provide a valid hour/minute.');
//   }

//   if (meridiem) {
//     if (hours < 1 || hours > 12) {
//       throw new ValidationError('Invalid timeSlot hour for 12-hour clock.');
//     }
//     if (meridiem === 'PM' && hours !== 12) {
//       hours += 12;
//     }
//     if (meridiem === 'AM' && hours === 12) {
//       hours = 0;
//     }
//   } else if (hours > 23) {
//     throw new ValidationError('Invalid timeSlot hour for 24-hour clock.');
//   }

//   return { hours, minutes };
// };

// const normalizeAppointmentCreateBody = (body: AppointmentCreateBody): CreateAppointmentDTO => {
//   const { date, timeSlot, ...rest } = body;

//   if (!rest.startTime && date && timeSlot) {
//     const baseDate = new Date(date);
//     if (Number.isNaN(baseDate.getTime())) {
//       throw new ValidationError('Invalid date format. Provide a valid ISO-8601 date string.');
//     }

//     const { hours, minutes } = parseLegacyTimeSlot(timeSlot);
//     const normalizedDate = new Date(Date.UTC(
//       baseDate.getUTCFullYear(),
//       baseDate.getUTCMonth(),
//       baseDate.getUTCDate(),
//       hours,
//       minutes,
//       0,
//       0,
//     ));

//     return {
//       ...rest,
//       startTime: normalizedDate.toISOString(),
//     } as CreateAppointmentDTO;
//   }

//   return rest as CreateAppointmentDTO;
// };
// export class AppointmentController extends BaseController {
//   constructor(private appointmentService: AppointmentService) {
//      super();
//   }

//   /** -----------------------------
//    *  CHECK-IN (Single Source of Truth)
//    *  ----------------------------- */
//   public checkIn = async (req: Request, res: Response) => {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const appointmentId = req.params.id;

//       // SINGLE SOURCE OF TRUTH
//       const result = await this.appointmentService.checkInAppointment(
//         appointmentId,
//         req.user
//       );

//       return this.sendSuccess(res, result);

//     } catch (err: any) {
//       console.error("CHECK-IN ERROR:", err);
//       return res.status(400).json({ error: err.message });
//     }
//   };


//   /** -----------------------------
//    *  OTHER APPOINTMENT METHODS
//    *  ----------------------------- */
//   public async createAppointment(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const appointmentPayload = normalizeAppointmentCreateBody(
//         req.body as AppointmentCreateBody
//       );

//       const appointment = await this.appointmentService.createAppointment(
//         appointmentPayload,
//         req.user
//       );

//       return this.sendSuccess(res, appointment, 201);

//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async getAppointments(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const clinicId = typeof req.query.clinicId === 'string'
//         ? req.query.clinicId
//         : DEFAULT_CLINIC_ID;

//       const appointments =
//         await this.appointmentService.getClinicAppointments(clinicId, req.user);

//       return this.sendSuccess(res, appointments);

//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }


//   public async getAppointmentById(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const appointment = await this.appointmentService.getById(
//         req.params.id,
//         req.user
//       );

//       if (!appointment)
//         return this.sendNotFound(res, "Appointment not found");

//       return this.sendSuccess(res, appointment);

//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }


//   public async updateAppointment(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const appointment =
//         await this.appointmentService.updateAppointment(
//           req.params.id,
//           req.body,
//           req.user
//         );

//       if (!appointment)
//         return this.sendNotFound(res, "Appointment not found");

//       return this.sendSuccess(res, appointment);

//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }


//   public async updateStatus(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const appointment = await this.appointmentService.updateStatus(
//         req.params.id,
//         req.body.status,
//         req.user
//       );

//       if (!appointment)
//         return this.sendNotFound(res, "Appointment not found");

//       return this.sendSuccess(res, appointment);

//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }


//   public async setWaitTime(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const appointment = await this.appointmentService.setWaitTime(
//         req.params.id,
//         Number(req.body.waitTime ?? 0),
//         req.user
//       );

//       if (!appointment)
//         return this.sendNotFound(res, "Appointment not found");

//       return this.sendSuccess(res, appointment);

//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }
// }


//Version #2:

// src/controllers/appointmentController.ts
import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
import type { CreateAppointmentDTO } from '@walkinwatch/common/types';
import type { Request, Response } from 'express';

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
    throw new ValidationError(
      'Invalid timeSlot format. Expected values like "14:30" or "2:30 PM".',
    );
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
    const normalizedDate = new Date(
      Date.UTC(
        baseDate.getUTCFullYear(),
        baseDate.getUTCMonth(),
        baseDate.getUTCDate(),
        hours,
        minutes,
        0,
        0,
      ),
    );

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

  // -----------------------------
  //  CHECK-IN (Single Source of Truth)
  // -----------------------------
  public checkIn = async (req: Request, res: Response) => {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const appointmentId = req.params.id;

      const result = await this.appointmentService.checkInAppointment(
        appointmentId,
        req.user,
      );

      return this.sendSuccess(res, result);
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('CHECK-IN ERROR:', err);
      return res.status(400).json({ error: err.message });
    }
  };

  // -----------------------------
  //  OTHER APPOINTMENT METHODS
  // -----------------------------
  public async createAppointment(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const appointmentPayload = normalizeAppointmentCreateBody(
        req.body as AppointmentCreateBody,
      );

      const appointment = await this.appointmentService.createAppointment(
        appointmentPayload,
        req.user,
      );

      return this.sendSuccess(res, appointment, 201);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async getAppointments(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const clinicId =
        typeof req.query.clinicId === 'string'
          ? req.query.clinicId
          : DEFAULT_CLINIC_ID;

      const appointments = await this.appointmentService.getClinicAppointments(
        clinicId,
        req.user,
      );

      return this.sendSuccess(res, appointments);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async getAppointmentById(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const appointment = await this.appointmentService.getById(
        req.params.id,
        req.user,
      );

      if (!appointment) return this.sendNotFound(res, 'Appointment not found');

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async updateAppointment(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const appointment = await this.appointmentService.updateAppointment(
        req.params.id,
        req.body,
        req.user,
      );

      if (!appointment) return this.sendNotFound(res, 'Appointment not found');

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async updateStatus(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const appointment = await this.appointmentService.updateStatus(
        req.params.id,
        req.body.status,
        req.user,
      );

      if (!appointment) return this.sendNotFound(res, 'Appointment not found');

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async setWaitTime(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const appointment = await this.appointmentService.setWaitTime(
        req.params.id,
        Number(req.body.waitTime ?? 0),
        req.user,
      );

      if (!appointment) return this.sendNotFound(res, 'Appointment not found');

      return this.sendSuccess(res, appointment);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }
}
