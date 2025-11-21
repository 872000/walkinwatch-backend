// import {
//   DEFAULT_CLINIC_BOOKING_HORIZON_DAYS,
// } from '@walkinwatch/common/constants';
// import type {
//   AppointmentDTO,
//   ClinicAvailabilitySlot,
//   ClinicDTO,
// } from '@walkinwatch/common/types';

// import { ValidationError } from '../errors/validationError';
// import type {
//   AppointmentRepository,
// } from '../repositories/appointmentRepository';
// import type { ClinicRepository } from '../repositories/clinicRepository';

// const ACTIVE_APPOINTMENT_STATUSES: AppointmentDTO['status'][] = [
//   'SCHEDULED',
//   'CHECKED_IN',
//   'IN_SESSION',
// ];

// const DAY_IN_MS = 24 * 60 * 60 * 1000;
// const FIVE_MINUTES_IN_MS = 5 * 60 * 1000;

// export class ClinicService {
//   constructor(
//     private clinicRepository: ClinicRepository,
//     private appointmentRepository: AppointmentRepository,
//     maxDaysInAdvance?: number,
//   ) {
//     const normalized = typeof maxDaysInAdvance === 'number' && Number.isFinite(maxDaysInAdvance)
//       ? Math.max(0, Math.floor(maxDaysInAdvance))
//       : DEFAULT_CLINIC_BOOKING_HORIZON_DAYS;
//     this.maxDaysInAdvance = normalized;
//   }

//   private readonly maxDaysInAdvance: number;

//   public async listActiveClinics(): Promise<ClinicDTO[]> {
//     const clinics = await this.clinicRepository.findActive();
//     return this.attachAvailability(clinics);
//   }

//   public async getClinic(id: string): Promise<ClinicDTO | null> {
//     const clinic = await this.clinicRepository.findById(id);
//     if (!clinic) {
//       return null;
//     }

//     const [enrichedClinic] = await this.attachAvailability([clinic]);
//     return enrichedClinic ?? null;
//   }

//   public async ensureClinicExists(id: string): Promise<void> {
//     const normalizedId = id.trim();
//     if (!normalizedId) {
//       throw new ValidationError('clinicId is required');
//     }
//     const exists = await this.clinicRepository.existsActive(normalizedId);
//     if (!exists) {
//       throw new ValidationError(`Clinic ${normalizedId} is not recognized or inactive.`);
//     }
//   }

//   private async attachAvailability(clinics: ClinicDTO[]): Promise<ClinicDTO[]> {
//     return Promise.all(
//       clinics.map(async (clinic) => {
//         const slots = clinic.metadata?.availableTimeSlots;
//         if (!slots || slots.length === 0) {
//           return {
//             ...clinic,
//             metadata: clinic.metadata
//               ? {
//                 ...clinic.metadata,
//                 bookingHorizonDays: this.maxDaysInAdvance,
//               }
//               : {
//                 availableTimeSlots: [],
//                 bookingHorizonDays: this.maxDaysInAdvance,
//               },
//           };
//         }

//         const filteredSlots = this.filterSlotsWithinHorizon(slots);
//         const slotTimes = this.extractSlotTimes(filteredSlots);
//         if (slotTimes.length === 0) {
//           return {
//             ...clinic,
//             metadata: {
//               ...(clinic.metadata ?? {}),
//               availableTimeSlots: [],
//               bookingHorizonDays: this.maxDaysInAdvance,
//             },
//           };
//         }

//         const earliest = new Date(Math.min(...slotTimes));
//         const latest = new Date(Math.max(...slotTimes) + (60 * 60 * 1000));
//         const appointments = await this.appointmentRepository.findByClinicIdAndDateRange(
//           clinic.id,
//           earliest,
//           latest,
//         );

//         const timezone = clinic.timezone ?? 'UTC';
//         const extractLocalParts = this.createLocalDateTimeExtractor(timezone);
//         const appointmentSlotKeys = new Set(
//           appointments
//             .filter((appointment) => ACTIVE_APPOINTMENT_STATUSES.includes(appointment.status))
//             .map((appointment) => this.buildSlotKey(extractLocalParts, appointment.startTime))
//             .filter((value): value is string => Boolean(value)),
//         );

//         const unavailableTimes = new Set<number>(
//           appointments
//             .filter((appointment) => ACTIVE_APPOINTMENT_STATUSES.includes(appointment.status))
//             .map((appointment) => {
//               const startTime = appointment.startTime instanceof Date
//                 ? appointment.startTime
//                 : new Date(appointment.startTime);
//               return startTime.getTime();
//             }),
//         );

//         const normalizedSlots = filteredSlots.map((slot) => {
//           if (!slot?.date) {
//             return {
//               ...slot,
//               isAvailable: false,
//             };
//           }

//           const slotTime = new Date(slot.date).getTime();
//           if (!Number.isFinite(slotTime)) {
//             return {
//               ...slot,
//               isAvailable: false,
//             };
//           }

//           const alreadyUnavailable = unavailableTimes.has(slotTime);
//           const slotKey = this.buildSlotKey(extractLocalParts, slot.date, slot.time);
//           const unavailableByKey = slotKey ? appointmentSlotKeys.has(slotKey) : false;
//           const baseAvailability = slot.isAvailable !== false;

//           return {
//             ...slot,
//             isAvailable: baseAvailability && !alreadyUnavailable && !unavailableByKey,
//           };
//         });

//         const updatedMetadata = {
//           ...(clinic.metadata ?? {}),
//           availableTimeSlots: normalizedSlots,
//           bookingHorizonDays: this.maxDaysInAdvance,
//         };

//         return {
//           ...clinic,
//           metadata: updatedMetadata,
//         };
//       }),
//     );
//   }

//   private extractSlotTimes(slots: ClinicAvailabilitySlot[]): number[] {
//     return slots
//       .map((slot) => {
//         if (!slot?.date) {
//           return Number.NaN;
//         }
//         const date = new Date(slot.date);
//         return date.getTime();
//       })
//       .filter((timestamp) => Number.isFinite(timestamp));
//   }

//   private filterSlotsWithinHorizon(slots: ClinicAvailabilitySlot[]): ClinicAvailabilitySlot[] {
//     if (!Array.isArray(slots) || slots.length === 0) {
//       return [];
//     }

//     const now = Date.now();
//     const earliestAllowed = now - FIVE_MINUTES_IN_MS;
//     const horizonWindow = (this.maxDaysInAdvance * DAY_IN_MS) + DAY_IN_MS;
//     const latestAllowed = now + horizonWindow;

//     return slots.filter((slot) => {
//       if (!slot?.date) {
//         return false;
//       }
//       const timestamp = new Date(slot.date).getTime();
//       if (!Number.isFinite(timestamp)) {
//         return false;
//       }
//       return timestamp >= earliestAllowed && timestamp <= latestAllowed;
//     });
//   }

//   private createLocalDateTimeExtractor(
//     timezone: string,
//   ): (value: string | Date) => { date: string; hour: string; minute: string } | null {
//     const formatter = new Intl.DateTimeFormat('en-CA', {
//       timeZone: timezone,
//       year: 'numeric',
//       month: '2-digit',
//       day: '2-digit',
//       hour: '2-digit',
//       minute: '2-digit',
//       hour12: false,
//     });

//     return (value: string | Date) => {
//       const date = value instanceof Date ? value : new Date(value);
//       if (Number.isNaN(date.getTime())) {
//         return null;
//       }

//       const parts = formatter.formatToParts(date);
//       const lookup: Record<string, string> = {};

//       for (const part of parts) {
//         if (part.type !== 'literal') {
//           lookup[part.type] = part.value;
//         }
//       }

//       const year = lookup.year;
//       const month = lookup.month;
//       const day = lookup.day;
//       const hour = lookup.hour;
//       const minute = lookup.minute;

//       if (!year || !month || !day || !hour || !minute) {
//         return null;
//       }

//       return {
//         date: `${year}-${month}-${day}`,
//         hour,
//         minute,
//       };
//     };
//   }

//   private parseSlotTimeLabel(label?: string | null): { hour: string; minute: string } | null {
//     if (!label) {
//       return null;
//     }

//     const normalized = label.trim().toUpperCase();
//     if (!normalized) {
//       return null;
//     }

//     const match = normalized.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/);
//     if (!match) {
//       return null;
//     }

//     let hour = Number.parseInt(match[1], 10);
//     const minute = (match[2] ?? '00').padStart(2, '0');
//     const meridiem = match[3];

//     if (Number.isNaN(hour)) {
//       return null;
//     }

//     if (meridiem === 'AM') {
//       hour = hour % 12;
//     } else if (meridiem === 'PM') {
//       hour = (hour % 12) + 12;
//     }

//     if (hour < 0 || hour > 23) {
//       return null;
//     }

//     return {
//       hour: hour.toString().padStart(2, '0'),
//       minute,
//     };
//   }

//   private buildSlotKey(
//     extractLocalParts: (value: string | Date) => { date: string; hour: string; minute: string } | null,
//     value: string | Date,
//     label?: string | null,
//   ): string | null {
//     const localParts = extractLocalParts(value);
//     if (!localParts) {
//       return null;
//     }

//     const labelParts = this.parseSlotTimeLabel(label);
//     const hour = labelParts?.hour ?? localParts.hour;
//     const minute = labelParts?.minute ?? localParts.minute;

//     if (!hour || !minute) {
//       return null;
//     }

//     return `${localParts.date}T${hour}:${minute}`;
//   }
// }


// //version #2:


import {
  DEFAULT_CLINIC_BOOKING_HORIZON_DAYS,
} from '@walkinwatch/common/constants';
import type {
  AppointmentDTO,
  ClinicAvailabilitySlot,
  ClinicDTO,
} from '@walkinwatch/common/types';

import { ValidationError } from '../errors/validationError';
import type {
  AppointmentRepository,
} from '../repositories/appointmentRepository';
import type { ClinicRepository } from '../repositories/clinicRepository';

const ACTIVE_APPOINTMENT_STATUSES: AppointmentDTO['status'][] = [
  'SCHEDULED',
  'CHECKED_IN',
  'IN_SESSION',
];

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const FIVE_MINUTES_IN_MS = 5 * 60 * 1000;

export class ClinicService {
  constructor(
    private clinicRepository: ClinicRepository,
    private appointmentRepository: AppointmentRepository,
    maxDaysInAdvance?: number,
  ) {
    const normalized =
      typeof maxDaysInAdvance === 'number' && Number.isFinite(maxDaysInAdvance)
        ? Math.max(0, Math.floor(maxDaysInAdvance))
        : DEFAULT_CLINIC_BOOKING_HORIZON_DAYS;
    this.maxDaysInAdvance = normalized;
  }

  private readonly maxDaysInAdvance: number;

  /**
   * ✅ Return a list of active clinics (all fields required by ClinicDTO)
   */
  public async listActiveClinics(): Promise<ClinicDTO[]> {
    const clinics = await this.clinicRepository.findActive();

    const mapped: ClinicDTO[] = clinics.map((clinic: any) => {
      const id =
        typeof clinic.id === 'string'
          ? clinic.id
          : clinic.id
          ? String(clinic.id)
          : (clinic as any)._id
          ? String((clinic as any)._id)
          : '';


      const metadata =
        clinic.metadata ?? {
          availableTimeSlots: [],
          bookingHorizonDays: this.maxDaysInAdvance,
        };

      return {
        id,
        code: clinic.code ?? '',
        name: clinic.name ?? '',
        timezone: clinic.timezone ?? 'America/Toronto',
        isActive: clinic.isActive ?? true,
        metadata,
        createdAt: clinic.createdAt ?? new Date(),
        updatedAt: clinic.updatedAt ?? new Date(),
      };
    });

    return this.attachAvailability(mapped);
  }

  /**
   * ✅ Fetch a single clinic safely
   */
  public async getClinic(id: string): Promise<ClinicDTO | null> {
    const clinic = await this.clinicRepository.findById(id);
    if (!clinic) return null;

    const metadata =
      clinic.metadata ?? {
        availableTimeSlots: [],
        bookingHorizonDays: this.maxDaysInAdvance,
      };

    const dto: ClinicDTO = {
        id:
          typeof clinic.id === 'string'
            ? clinic.id
            : clinic.id
            ? String(clinic.id)
            : (clinic as any)?._id
            ? String((clinic as any)._id)
            : '',
        code: clinic.code ?? '',
        name: clinic.name ?? '',
        timezone: clinic.timezone ?? 'America/Toronto',
        isActive: clinic.isActive ?? true,
        metadata,
        createdAt: clinic.createdAt ?? new Date(),
        updatedAt: clinic.updatedAt ?? new Date(),
      };


    const [enrichedClinic] = await this.attachAvailability([dto]);
    return enrichedClinic ?? null;
  }

  public async ensureClinicExists(id: string): Promise<void> {
    const normalizedId = id.trim();
    if (!normalizedId) {
      throw new ValidationError('clinicId is required');
    }
    const exists = await this.clinicRepository.existsActive(normalizedId);
    if (!exists) {
      throw new ValidationError(
        `Clinic ${normalizedId} is not recognized or inactive.`,
      );
    }
  }

  /**
   * ✅ Keeps all slot logic intact
   */
  private async attachAvailability(clinics: ClinicDTO[]): Promise<ClinicDTO[]> {
    return Promise.all(
      clinics.map(async (clinic) => {
        const slots = clinic.metadata?.availableTimeSlots;
        if (!slots || slots.length === 0) {
          return {
            ...clinic,
            metadata: {
              ...clinic.metadata,
              availableTimeSlots: [],
              bookingHorizonDays: this.maxDaysInAdvance,
            },
          };
        }

        const filteredSlots = this.filterSlotsWithinHorizon(slots);
        const slotTimes = this.extractSlotTimes(filteredSlots);

        if (slotTimes.length === 0) {
          return {
            ...clinic,
            metadata: {
              ...clinic.metadata,
              availableTimeSlots: [],
              bookingHorizonDays: this.maxDaysInAdvance,
            },
          };
        }

        const earliest = new Date(Math.min(...slotTimes));
        const latest = new Date(Math.max(...slotTimes) + 60 * 60 * 1000);

        const appointments =
          await this.appointmentRepository.findByClinicIdAndDateRange(
            clinic.id,
            earliest,
            latest,
          );

        const timezone = clinic.timezone ?? 'UTC';
        const extractLocalParts = this.createLocalDateTimeExtractor(timezone);
        const appointmentSlotKeys = new Set(
          appointments
            .filter((appointment) =>
              ACTIVE_APPOINTMENT_STATUSES.includes(appointment.status),
            )
            .map((appointment) =>
              this.buildSlotKey(extractLocalParts, appointment.startTime),
            )
            .filter((value): value is string => Boolean(value)),
        );

        const unavailableTimes = new Set<number>(
          appointments
            .filter((appointment) =>
              ACTIVE_APPOINTMENT_STATUSES.includes(appointment.status),
            )
            .map((appointment) => {
              const startTime =
                appointment.startTime instanceof Date
                  ? appointment.startTime
                  : new Date(appointment.startTime);
              return startTime.getTime();
            }),
        );

        const normalizedSlots = filteredSlots.map((slot) => {
          if (!slot?.date) return { ...slot, isAvailable: false };
          const slotTime = new Date(slot.date).getTime();
          if (!Number.isFinite(slotTime))
            return { ...slot, isAvailable: false };

          const alreadyUnavailable = unavailableTimes.has(slotTime);
          const slotKey = this.buildSlotKey(
            extractLocalParts,
            slot.date,
            slot.time,
          );
          const unavailableByKey = slotKey
            ? appointmentSlotKeys.has(slotKey)
            : false;
          const baseAvailability = slot.isAvailable !== false;

          return {
            ...slot,
            isAvailable:
              baseAvailability && !alreadyUnavailable && !unavailableByKey,
          };
        });

        return {
          ...clinic,
          metadata: {
            ...clinic.metadata,
            availableTimeSlots: normalizedSlots,
            bookingHorizonDays: this.maxDaysInAdvance,
          },
        };
      }),
    );
  }

  private extractSlotTimes(slots: ClinicAvailabilitySlot[]): number[] {
    return slots
      .map((slot) => {
        if (!slot?.date) return Number.NaN;
        const date = new Date(slot.date);
        return date.getTime();
      })
      .filter((timestamp) => Number.isFinite(timestamp));
  }

  private filterSlotsWithinHorizon(
    slots: ClinicAvailabilitySlot[],
  ): ClinicAvailabilitySlot[] {
    if (!Array.isArray(slots) || slots.length === 0) return [];

    const now = Date.now();
    const earliestAllowed = now - FIVE_MINUTES_IN_MS;
    const horizonWindow = this.maxDaysInAdvance * DAY_IN_MS + DAY_IN_MS;
    const latestAllowed = now + horizonWindow;

    return slots.filter((slot) => {
      if (!slot?.date) return false;
      const timestamp = new Date(slot.date).getTime();
      if (!Number.isFinite(timestamp)) return false;
      return timestamp >= earliestAllowed && timestamp <= latestAllowed;
    });
  }

  private createLocalDateTimeExtractor(
    timezone: string,
  ): (
    value: string | Date,
  ) => { date: string; hour: string; minute: string } | null {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    return (value: string | Date) => {
      const date = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(date.getTime())) return null;

      const parts = formatter.formatToParts(date);
      const lookup: Record<string, string> = {};

      for (const part of parts) {
        if (part.type !== 'literal') lookup[part.type] = part.value;
      }

      const { year, month, day, hour, minute } = lookup;
      if (!year || !month || !day || !hour || !minute) return null;

      return { date: `${year}-${month}-${day}`, hour, minute };
    };
  }

  private parseSlotTimeLabel(
    label?: string | null,
  ): { hour: string; minute: string } | null {
    if (!label) return null;
    const normalized = label.trim().toUpperCase();
    if (!normalized) return null;

    const match = normalized.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/);
    if (!match) return null;

    let hour = Number.parseInt(match[1], 10);
    const minute = (match[2] ?? '00').padStart(2, '0');
    const meridiem = match[3];

    if (Number.isNaN(hour)) return null;
    if (meridiem === 'AM') hour = hour % 12;
    else if (meridiem === 'PM') hour = (hour % 12) + 12;
    if (hour < 0 || hour > 23) return null;

    return { hour: hour.toString().padStart(2, '0'), minute };
  }

  private buildSlotKey(
    extractLocalParts: (
      value: string | Date,
    ) => { date: string; hour: string; minute: string } | null,
    value: string | Date,
    label?: string | null,
  ): string | null {
    const localParts = extractLocalParts(value);
    if (!localParts) return null;

    const labelParts = this.parseSlotTimeLabel(label);
    const hour = labelParts?.hour ?? localParts.hour;
    const minute = labelParts?.minute ?? localParts.minute;
    if (!hour || !minute) return null;

    return `${localParts.date}T${hour}:${minute}`;
  }
}
