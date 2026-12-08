import { DEFAULT_CLINIC_BOOKING_HORIZON_DAYS } from '@walkinwatch/common/constants';
import type {
  AppointmentDTO,
  AppointmentStatus,
  CreateAppointmentDTO,
  UpdateAppointmentDTO,
  UserDTO,
  WalkInPriority,
} from '@walkinwatch/common/types';
import { MongoServerError } from 'mongodb';

import { ConflictError } from '../errors/conflictError';
import { ForbiddenError } from '../errors/forbiddenError';
import { ValidationError } from '../errors/validationError';
import { tokenFlowHub } from '../realtime/tokenFlowHub';
import type { AppointmentRepository } from '../repositories/appointmentRepository';
import type { WalkInRepository } from '../repositories/walkInRepository';
import { logWarn } from '../utils/logger';
import type WebSocketManager from '../websockets/websocketManager';

import type { ClinicService } from './clinicService';
import type { AppointmentConfirmationPayload } from './notifications/emailService';
import type { WaitTimeService } from './waitTimeService';   // <-- ✔ import TYPE ONLY


export interface ClinicAvailabilityPublisher {
  notifyClinicAvailabilityChanged(clinicId: string): Promise<void>;
}

export interface AppointmentConfirmationNotifier {
  sendAppointmentConfirmation(payload: AppointmentConfirmationPayload): Promise<void>;
}

const MANAGE_ROLES = ['ADMIN', 'STAFF'];
const DUPLICATE_APPT = 'You already have an active appointment at this time.';
const SLOT_UNAVAILABLE = 'Selected time slot is no longer available.';

export class AppointmentService {
  private readonly maxDaysInAdvance: number;

  // ✔ Added waitTimeService to constructor (DI pattern)
  constructor(
    private appointmentRepository: AppointmentRepository,
    private clinicService: ClinicService,
    private walkInRepository: WalkInRepository,
    private websocketManager: WebSocketManager,
    private waitTimeService: WaitTimeService,      // <-- ✔ FIXED
    private clinicAvailabilityPublisher?: ClinicAvailabilityPublisher,
    maxDaysInAdvance?: number,
    private appointmentConfirmationNotifier?: AppointmentConfirmationNotifier,
  ) {
    const normalized =
      typeof maxDaysInAdvance === 'number' && Number.isFinite(maxDaysInAdvance)
        ? Math.max(0, Math.floor(maxDaysInAdvance))
        : DEFAULT_CLINIC_BOOKING_HORIZON_DAYS;

    this.maxDaysInAdvance = normalized;
  }

  // ------------------------------------------------------------
  // Utilities
  // ------------------------------------------------------------
  private hasManageRole(user: UserDTO): boolean {
    return user.roles?.some(r => MANAGE_ROLES.includes(r.toUpperCase())) ?? false;
  }

  private ensureCanManage(user: UserDTO, appointment: AppointmentDTO) {
    if (!this.hasManageRole(user) && appointment.createdBy !== user.id) {
      throw new ForbiddenError('Insufficient permissions to modify this appointment');
    }
  }

  private parseStartTime(value: string | Date): Date {
    const dt = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(dt.getTime())) {
      throw new ValidationError('Invalid start time');
    }
    return dt;
  }

  private ensureFuture(dt: string | Date) {
    const parsed = this.parseStartTime(dt);
    if (parsed.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new ValidationError('Start time must be in the future (with five-minute grace)');
    }
  }

  private ensureWithinHorizon(dt: string | Date) {
    const parsed = this.parseStartTime(dt);
    const windowMS =
      this.maxDaysInAdvance * 24 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000;
    if (parsed.getTime() > Date.now() + windowMS) {
      throw new ValidationError(
        `Start time cannot be more than ${this.maxDaysInAdvance} days in advance.`,
      );
    }
  }

  private broadcastAppointment(appt: AppointmentDTO) {
    try {
      this.websocketManager?.broadcastToClinic(appt.clinicId, {
        type: 'APPOINTMENT_UPDATED',
        payload: appt,
      });
    } catch (err) {
      console.error('WS broadcast failed:', err);
    }
  }

  private publishAvailabilityChange(clinicId: string): void {
    if (!this.clinicAvailabilityPublisher) return;

    void this.clinicAvailabilityPublisher
      .notifyClinicAvailabilityChanged(clinicId)
      .catch(err => {
        logWarn('Failed to broadcast clinic availability change', {
          clinicId,
          error: err instanceof Error ? err.message : err,
        });
      });
  }

  private async sendAppointmentConfirmation(
    appointment: AppointmentDTO,
    clinic: Awaited<ReturnType<ClinicService['getClinic']>> | null,
    user: UserDTO,
    request: CreateAppointmentDTO,
  ): Promise<void> {
    if (!this.appointmentConfirmationNotifier) {
      return;
    }

    const recipient = this.resolveRecipient(user, request);
    if (!recipient) {
      return;
    }

    try {
      await this.appointmentConfirmationNotifier.sendAppointmentConfirmation({
        appointment,
        clinic: clinic ?? undefined,
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        timezone: clinic?.timezone ?? 'UTC',
      });
    } catch (error) {
      logWarn('Failed to dispatch appointment confirmation notification', {
        appointmentId: appointment.id,
        clinicId: appointment.clinicId,
        error: error instanceof Error ? error.message : error,
      });
    }
  }

  private resolveRecipient(
    user: UserDTO,
    request: CreateAppointmentDTO,
  ): { email: string; name?: string | null } | null {
    const contactEmail = this.extractEmail(request.contactInfo);
    if (contactEmail) {
      return {
        email: contactEmail,
        name: user.name,
      };
    }

    const userEmail = this.extractEmail(user.email);
    if (userEmail) {
      return {
        email: userEmail,
        name: user.name,
      };
    }

    return null;
  }

  private extractEmail(candidate?: string | null): string | null {
    const value = candidate?.trim();
    if (!value) {
      return null;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailPattern.test(value) ? value : null;
  }

  // ------------------------------------------------------------
  // CRUD: Get
  // ------------------------------------------------------------
  public async getById(id: string, user: UserDTO): Promise<AppointmentDTO | null> {
    const appt = await this.appointmentRepository.findById(id);
    if (!appt) return null;

    this.ensureCanManage(user, appt);
    return appt;
  }

  public async getClinicAppointments(
    clinicId: string | undefined,
    user: UserDTO,
  ): Promise<AppointmentDTO[]> {
    const normalizedClinicId = clinicId?.trim();
    const wantsAllClinics =
      !normalizedClinicId || normalizedClinicId.toLowerCase() === 'all';

    if (wantsAllClinics) {
      if (this.hasManageRole(user)) {
        return this.appointmentRepository.findAll();
      }

      if (!user.id) {
        return [];
      }

      return this.appointmentRepository.findByUserId(user.id);
    }

    await this.clinicService.ensureClinicExists(normalizedClinicId);

    if (this.hasManageRole(user)) {
      return this.appointmentRepository.findByClinicId(normalizedClinicId);
    }

    if (!user.id) {
      return [];
    }

    return this.appointmentRepository.findByClinicIdForUser(
      normalizedClinicId,
      user.id,
    );
  }

  // ------------------------------------------------------------
  // Create
  // ------------------------------------------------------------
  public async createAppointment(
    data: CreateAppointmentDTO,
    user: UserDTO,
  ): Promise<AppointmentDTO> {
    const clinicId = data.clinicId?.trim();
    if (!clinicId) throw new ValidationError('clinicId is required');
    if (!data.startTime?.toString().trim()) {
      throw new ValidationError('startTime is required');
    }

    await this.clinicService.ensureClinicExists(clinicId);
    const clinicDetails = await this.clinicService.getClinic(clinicId).catch(() => null);

    const dt = this.parseStartTime(data.startTime);
    this.ensureFuture(dt);
    this.ensureWithinHorizon(dt);

    const requestedPatientId = data.patientId?.trim();
    const patientId = requestedPatientId || user.id;
    const isSelfBooking = patientId === user.id;
    const explicitPatientName = (data as any).patientName?.trim();
    const derivedPatientName =
      explicitPatientName || (isSelfBooking ? user.name?.trim() : undefined);
    const ownerIds = new Set<string>([patientId, user.id]);

    const existing =
      await this.appointmentRepository.findActiveByClinicAndStartTimeForOwners(
        clinicId,
        dt,
        Array.from(ownerIds),
      );
    if (existing) throw new ConflictError(DUPLICATE_APPT);

    const slotTaken = await this.appointmentRepository.hasActiveAppointment(
      clinicId,
      dt,
    );
    if (slotTaken) throw new ConflictError(SLOT_UNAVAILABLE);

    let appt: AppointmentDTO;
    try {
      appt = await this.appointmentRepository.create({
        clinicId,
        startTime: dt.toISOString(),
        durationMinutes: data.durationMinutes ?? 30,
        createdBy: user.id,
        patientId,
        providerId: data.providerId ?? null,
        reasonCode: data.reasonCode ?? null,
        notes: data.notes ?? null,
        contactInfo: data.contactInfo ?? null,
        patientName: derivedPatientName ?? null,
        providerName: null,
      });
    } catch (err) {
      if (err instanceof MongoServerError && err.code === 11000) {
        throw new ConflictError(DUPLICATE_APPT);
      }
      throw err;
    }

    const normalizedAppointment = {
      ...appt,
      patientId: appt.patientId ?? patientId,
      patientName: appt.patientName ?? derivedPatientName ?? undefined,
    };

    this.publishAvailabilityChange(clinicId);
    this.broadcastAppointment(normalizedAppointment);

    void this.sendAppointmentConfirmation(
      normalizedAppointment,
      clinicDetails,
      user,
      data,
    );

    return normalizedAppointment;
  }

  // ------------------------------------------------------------
  // Update Appointment
  // ------------------------------------------------------------
  public async updateAppointment(
    id: string,
    updates: UpdateAppointmentDTO,
    user: UserDTO,
  ): Promise<AppointmentDTO | null> {
    const appt = await this.appointmentRepository.findById(id);
    if (!appt) return null;

    this.ensureCanManage(user, appt);

    const next = { ...updates };

    if (next.startTime) {
      this.ensureFuture(next.startTime);
      this.ensureWithinHorizon(next.startTime);
    }

    const updated = await this.appointmentRepository.update(id, next);
    if (updated) {
      this.publishAvailabilityChange(updated.clinicId);
      this.broadcastAppointment(updated);
    }

    return updated;
  }

  // ------------------------------------------------------------
  // Update Status
  // ------------------------------------------------------------
  public async updateStatus(
    id: string,
    status: AppointmentStatus,
    user: UserDTO,
  ): Promise<AppointmentDTO | null> {
    const appt = await this.appointmentRepository.findById(id);
    if (!appt) return null;

    this.ensureCanManage(user, appt);

    const valid = [
      'SCHEDULED',
      'CHECKED_IN',
      'IN_SESSION',
      'COMPLETED',
      'CANCELLED',
      'NO_SHOW',
    ];
    if (!valid.includes(status)) {
      throw new ValidationError('Unsupported appointment status transition');
    }

    const updates: UpdateAppointmentDTO = { status };

    if (status === 'CHECKED_IN') updates.checkInTime = new Date();

    const updated = await this.appointmentRepository.update(id, updates);

    if (updated) {
      this.publishAvailabilityChange(updated.clinicId);
      this.broadcastAppointment(updated);

      // 🔥 Recompute queue for CANCELLED / NO_SHOW
      if (status === 'CANCELLED' || status === 'NO_SHOW') {
        try {
          await this.waitTimeService.recomputeForClinic(updated.clinicId);  // ✔ FIXED
        } catch (err) {
          console.error(
            'waitTimeService.recomputeForClinic (appointment status) failed:',
            err,
          );
        }
      }
    }

    return updated;
  }

  // ------------------------------------------------------------
  // CHECK-IN → CREATE TOKEN
  // ------------------------------------------------------------
  public async checkIn(appointmentId: string, user: UserDTO) {
    const appt = await this.getById(appointmentId, user);
    if (!appt) throw new Error('Appointment not found');

    const checkedIn = await this.updateStatus(
      appointmentId,
      'CHECKED_IN',
      user,
    );
    if (!checkedIn) throw new Error('Failed to update appointment');

    const payload = {
      clinicId: checkedIn.clinicId,
      patientName: checkedIn.patientName ?? user.name ?? 'Appointment Patient',
      reason: checkedIn.reasonCode ?? 'Appointment',
      priority: 'STANDARD' as WalkInPriority,
      slotId: new Date(checkedIn.startTime).toISOString(),
      contactInfo: checkedIn.contactInfo ?? user.email,
      notes: checkedIn.notes ?? '',
      issuedBy: user.id,
      sourceType: 'APPOINTMENT' as const,
      appointmentId: checkedIn.id,
    };

    const token = await this.walkInRepository.create(payload);

    tokenFlowHub.broadcast({
      type: 'TOKEN_CREATED',
      clinicId: token.clinicId,
      payload: token,
    });

    // 🔥 Recompute wait time for this clinic
    try {
      await this.waitTimeService.recomputeForClinic(checkedIn.clinicId);   // ✔ FIXED
    } catch (err) {
      console.error(
        'waitTimeService.recomputeForClinic (appointment check-in) failed:',
        err,
      );
    }

    return {
      appointment: checkedIn,
      token,
    };
  }

  public async checkInAppointment(appointmentId: string, user: UserDTO) {
    return this.checkIn(appointmentId, user);
  }

  // ------------------------------------------------------------
  // Set Manual Wait Time
  // ------------------------------------------------------------
  public async setWaitTime(
    id: string,
    waitTime: number,
    user: UserDTO,
  ): Promise<AppointmentDTO | null> {
    const appt = await this.appointmentRepository.findById(id);
    if (!appt) return null;

    this.ensureCanManage(user, appt);
    const normalized = Math.max(0, Math.round(waitTime));

    return this.appointmentRepository.update(id, { waitTime: normalized });
  }
}
