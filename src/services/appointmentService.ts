import { DEFAULT_CLINIC_BOOKING_HORIZON_DAYS } from '@walkinwatch/common/constants';
import type { AppointmentDTO, AppointmentStatus, CreateAppointmentDTO, UpdateAppointmentDTO, UserDTO } from '@walkinwatch/common/types';
import { MongoServerError } from 'mongodb';

import { ConflictError } from '../errors/conflictError';
import { ForbiddenError } from '../errors/forbiddenError';
import { ValidationError } from '../errors/validationError';
import type { AppointmentRepository } from '../repositories/appointmentRepository';
import { logWarn } from '../utils/logger';
import type { ClinicService } from './clinicService';
import type { AppointmentConfirmationPayload } from './notifications/emailService';
import type { WalkInPriority } from '@walkinwatch/common/types';
import { WalkInRepository } from '../repositories/walkInRepository';
import WebSocketManager from '../websockets/websocketManager';
import { tokenFlowHub } from '../realtime/tokenFlowHub';
const MANAGE_ROLES = ['ADMIN', 'STAFF'];
const DUPLICATE_APPOINTMENT_MESSAGE = 'You already have an active appointment at this time.';
const SLOT_UNAVAILABLE_MESSAGE = 'Selected time slot is no longer available.';

export interface ClinicAvailabilityPublisher {
  notifyClinicAvailabilityChanged(clinicId: string): Promise<void>;
}

export interface AppointmentConfirmationNotifier {
  sendAppointmentConfirmation(payload: AppointmentConfirmationPayload): Promise<void>;
}

export class AppointmentService {
  constructor(
    private appointmentRepository: AppointmentRepository,
    private clinicService: ClinicService,
    private walkInRepository: WalkInRepository,
    private websocketManager: WebSocketManager,
    private clinicAvailabilityPublisher?: ClinicAvailabilityPublisher,
    maxDaysInAdvance?: number,
    private appointmentConfirmationNotifier?: AppointmentConfirmationNotifier,
  ) {
    const normalized = typeof maxDaysInAdvance === 'number' && Number.isFinite(maxDaysInAdvance)
      ? Math.max(0, Math.floor(maxDaysInAdvance))
      : DEFAULT_CLINIC_BOOKING_HORIZON_DAYS;

    this.maxDaysInAdvance = normalized;
  }

  private readonly maxDaysInAdvance: number;

  private hasManageRole(user: UserDTO): boolean {
    return user.roles?.some((role) => MANAGE_ROLES.includes(role.toUpperCase())) ?? false;
  }

  private broadcast(appointment: any) {
  try {
    this.websocketManager?.broadcastToClinic(appointment.clinicId, {
      type: 'APPOINTMENT_UPDATED',
      payload: appointment,
    });
  } catch (err) {
    console.error('WS broadcast failed:', err);
  }
}

  private parseStartTime(startTime: string | Date): Date {
    const parsed = startTime instanceof Date ? startTime : new Date(startTime);
    if (Number.isNaN(parsed.getTime())) {
      throw new ValidationError('Invalid start time. Provide an ISO-8601 timestamp.');
    }
    return parsed;
  }

  private broadcastAppointment(appointment: AppointmentDTO) {
  try {
    this.websocketManager?.broadcastToClinic(appointment.clinicId, {
      type: "APPOINTMENT_UPDATED",
      payload: appointment
    });
  } catch (err) {
    console.error("WS broadcast failed:", err);
  }
}


  private ensureFuture(startTime: string | Date) {
    const parsed = this.parseStartTime(startTime);
    if (parsed.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new ValidationError('Start time must be in the future (with five-minute grace).');
    }
  }

  private ensureWithinHorizon(startTime: string | Date) {
    const parsed = this.parseStartTime(startTime);
    const horizonWindowMs = (this.maxDaysInAdvance * 24 * 60 * 60 * 1000) + (24 * 60 * 60 * 1000);
    const latestAllowed = Date.now() + horizonWindowMs;
    if (parsed.getTime() > latestAllowed) {
      throw new ValidationError(`Start time cannot be more than ${this.maxDaysInAdvance} day${this.maxDaysInAdvance === 1 ? '' : 's'} in advance.`);
    }
  }

  private ensureCanManage(user: UserDTO, appointment: AppointmentDTO) {
    const hasRole = this.hasManageRole(user);
    if (!hasRole && appointment.createdBy !== user.id) {
      throw new ForbiddenError('Insufficient permissions to modify this appointment');
    }
  }

  public async getById(id: string, user: UserDTO): Promise<AppointmentDTO | null> {
    const appointment = await this.appointmentRepository.findById(id);
    if (!appointment) {
      return null;
    }
    this.ensureCanManage(user, appointment);
    return appointment;
  }

  private buildOwnerIdentifiers(patientId: string | null, createdBy: string): string[] {
    const identifiers = new Set<string>();
    if (patientId) {
      identifiers.add(patientId);
    }
    if (createdBy) {
      identifiers.add(createdBy);
    }
    return Array.from(identifiers);
  }

  public async createAppointment(data: CreateAppointmentDTO, user: UserDTO): Promise<AppointmentDTO> {
    const clinicId = data.clinicId?.trim();
    if (!clinicId) {
      throw new ValidationError('clinicId is required');
    }

    if (!data.startTime?.toString().trim()) {
      throw new ValidationError('startTime is required');
    }

    await this.clinicService.ensureClinicExists(clinicId);
    const clinicDetails = await this.clinicService.getClinic(clinicId).catch(() => null);

    const parsedStartTime = this.parseStartTime(data.startTime);
    this.ensureFuture(parsedStartTime);
    this.ensureWithinHorizon(parsedStartTime);

    const requestedPatientId = data.patientId?.trim();
    const patientId = requestedPatientId || user.id;
    const createdBy = user.id;
    const isSelfBooking = patientId === user.id;
    const derivedPatientName = isSelfBooking ? user.name?.trim() : undefined;
    const ownerIdentifiers = this.buildOwnerIdentifiers(patientId, createdBy);

    const existingAppointment = await this.appointmentRepository.findActiveByClinicAndStartTimeForOwners(
      clinicId,
      parsedStartTime,
      ownerIdentifiers,
    );
    if (existingAppointment) {
      throw new ConflictError(DUPLICATE_APPOINTMENT_MESSAGE);
    }

    const slotUnavailable = await this.appointmentRepository.hasActiveAppointment(clinicId, parsedStartTime);
    if (slotUnavailable) {
      throw new ConflictError(SLOT_UNAVAILABLE_MESSAGE);
    }

    let appointment: AppointmentDTO;
    try {
      appointment = await this.appointmentRepository.create({
        clinicId,
        startTime: parsedStartTime.toISOString(),
        durationMinutes: data.durationMinutes ?? 30,
        createdBy,
        patientId,
        providerId: data.providerId ?? null,
        reasonCode: data.reasonCode ?? null,
        notes: data.notes ?? null,
        contactInfo: data.contactInfo ?? null,
        patientName: derivedPatientName ?? null,
        providerName: null,
      });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        throw new ConflictError(DUPLICATE_APPOINTMENT_MESSAGE);
      }
      throw error;
    }

    const normalizedAppointment = {
      ...appointment,
      patientId: appointment.patientId ?? patientId,
      patientName: appointment.patientName ?? derivedPatientName ?? undefined,
    };

    this.publishAvailabilityChange(clinicId);

    void this.sendAppointmentConfirmation(normalizedAppointment, clinicDetails, user, data);

    // return normalizedAppointment;
    this.broadcastAppointment(normalizedAppointment);
    return normalizedAppointment;

  }

  public async getClinicAppointments(clinicId: string | undefined, user: UserDTO): Promise<AppointmentDTO[]> {
    const normalizedClinicId = clinicId?.trim();
    const wantsAllClinics = !normalizedClinicId || normalizedClinicId.toLowerCase() === 'all';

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

    return this.appointmentRepository.findByClinicIdForUser(normalizedClinicId, user.id);
  }

  public async updateAppointment(
    id: string,
    updates: UpdateAppointmentDTO,
    user: UserDTO,
  ): Promise<AppointmentDTO | null> {
    const appointment = await this.appointmentRepository.findById(id);
    if (!appointment) {
      return null;
    }

    this.ensureCanManage(user, appointment);

    const normalizedUpdates: UpdateAppointmentDTO = { ...updates };

    if (normalizedUpdates.startTime) {
      this.ensureFuture(normalizedUpdates.startTime);
      this.ensureWithinHorizon(normalizedUpdates.startTime);
    }

    if (normalizedUpdates.patientId !== undefined) {
      if (normalizedUpdates.patientId === null) {
        normalizedUpdates.patientId = null;
      } else {
        const trimmedPatientId = normalizedUpdates.patientId.trim();
        normalizedUpdates.patientId = trimmedPatientId || null;
      }
    }

    if (normalizedUpdates.clinicId) {
      normalizedUpdates.clinicId = normalizedUpdates.clinicId.trim();
      if (!normalizedUpdates.clinicId) {
        throw new ValidationError('clinicId cannot be empty');
      }
      if (normalizedUpdates.clinicId !== appointment.clinicId) {
        await this.clinicService.ensureClinicExists(normalizedUpdates.clinicId);
      }
    }

    const effectiveClinicId = normalizedUpdates.clinicId ?? appointment.clinicId;
    const effectivePatientId = normalizedUpdates.patientId !== undefined
      ? normalizedUpdates.patientId
      : appointment.patientId ?? null;
    const effectiveStartTime = normalizedUpdates.startTime
      ? this.parseStartTime(normalizedUpdates.startTime)
      : (appointment.startTime instanceof Date ? appointment.startTime : new Date(appointment.startTime));

    const shouldCheckConflict = (
      effectiveClinicId !== appointment.clinicId
      || (normalizedUpdates.startTime
        && effectiveStartTime.getTime()
          !== (appointment.startTime instanceof Date ? appointment.startTime.getTime() : new Date(appointment.startTime).getTime()))
      || normalizedUpdates.patientId !== undefined
    );

    if (shouldCheckConflict) {
      const ownerIdentifiers = this.buildOwnerIdentifiers(effectivePatientId, appointment.createdBy);
      const conflictingAppointment = await this.appointmentRepository.findActiveByClinicAndStartTimeForOwners(
        effectiveClinicId,
        effectiveStartTime,
        ownerIdentifiers,
        id,
      );

      if (conflictingAppointment) {
        throw new ConflictError(DUPLICATE_APPOINTMENT_MESSAGE);
      }

      const slotUnavailable = await this.appointmentRepository.hasActiveAppointment(
        effectiveClinicId,
        effectiveStartTime,
        id,
      );
      if (slotUnavailable) {
        throw new ConflictError(SLOT_UNAVAILABLE_MESSAGE);
      }
    }

    const bookingOwnerId = effectivePatientId ?? appointment.createdBy;

    try {
      const updatedAppointment = await this.appointmentRepository.update(id, normalizedUpdates, bookingOwnerId);

      if (updatedAppointment) {
        this.publishAvailabilityChange(updatedAppointment.clinicId);
        this.broadcastAppointment(updatedAppointment);
        if (updatedAppointment.clinicId !== appointment.clinicId) {
          this.publishAvailabilityChange(appointment.clinicId);

          this.broadcastAppointment(updatedAppointment);
        }
      }
      

      return updatedAppointment;
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        throw new ConflictError(DUPLICATE_APPOINTMENT_MESSAGE);
      }
      throw error;
    }
  }

  public async updateStatus(
    id: string,
    status: AppointmentStatus,
    user: UserDTO,
  ): Promise<AppointmentDTO | null> {
    const appointment = await this.appointmentRepository.findById(id);
    if (!appointment) {
      return null;
    }

    this.ensureCanManage(user, appointment);

    if (!['SCHEDULED','CHECKED_IN','IN_SESSION','COMPLETED','CANCELLED','NO_SHOW'].includes(status)) {
      throw new ValidationError('Unsupported appointment status transition');
    }

    const updates: UpdateAppointmentDTO = { status };

    if (status === 'CHECKED_IN') {
      updates.checkInTime = new Date();
    }
    if (status === 'IN_SESSION') {
      const serviceStartTime = new Date();
      const waitTime = appointment.checkInTime
        ? Math.max(0, Math.round((serviceStartTime.getTime() - appointment.checkInTime.getTime()) / 60000))
        : undefined;
      updates.serviceStartTime = serviceStartTime;
      if (waitTime !== undefined) {
        updates.waitTime = waitTime;
      }
    }
    if (status === 'COMPLETED') {
      const completedAt = new Date();
      const waitTime = appointment.checkInTime
        ? Math.max(0, Math.round((completedAt.getTime() - appointment.checkInTime.getTime()) / 60000))
        : appointment.waitTime;
      updates.serviceStartTime = appointment.serviceStartTime ?? completedAt;
      updates.waitTime = waitTime;
    }

    const updatedAppointment = await this.appointmentRepository.update(id, updates);

    if (updatedAppointment) {
      this.publishAvailabilityChange(updatedAppointment.clinicId);
    }

    return updatedAppointment;
  }

  public async checkIn(appointmentId: string, user: UserDTO) {
    // 1️⃣ Load + permission check (reuses existing logic)
    const appointment = await this.getById(appointmentId, user);
    if (!appointment) {
      throw new Error('Appointment not found');
    }

    // 2️⃣ Mark appointment as CHECKED_IN using your existing status pipeline
    const checkedIn = await this.updateStatus(appointmentId, 'CHECKED_IN', user);
    if (!checkedIn) {
      throw new Error('Failed to update appointment status');
    }

    // 3️⃣ Build queue entry for unified queue
    const queuePayload = {
      clinicId: checkedIn.clinicId,
      patientName: checkedIn.patientName ?? (user.name ?? 'Appointment Patient'),
      reason: checkedIn.reasonCode ?? 'Appointment',
      priority: 'STANDARD' as WalkInPriority,
      slotId: new Date(checkedIn.startTime).toISOString(),
      contactInfo: checkedIn.contactInfo ?? user.email ?? undefined,
      notes: checkedIn.notes ?? undefined,
      issuedBy: user.email ?? 'system',

      // unified-queue fields
      sourceType: 'APPOINTMENT' as const,
      appointmentId: checkedIn.id,
    };

    const queueEntry = await this.walkInRepository.create(queuePayload);

    // 4️⃣ Real-time broadcast to all connected queue clients
    tokenFlowHub.broadcast({
      type: 'TOKEN_CREATED',
      clinicId: queueEntry.clinicId,
      payload: queueEntry,
    });

    // (keep websocketManager around for other flows if needed later)
    return {
      appointment: checkedIn,
      queueEntry,
    };
  }

  public async setWaitTime(
    id: string,
    waitTime: number,
    user: UserDTO,
  ): Promise<AppointmentDTO | null> {
    const appointment = await this.appointmentRepository.findById(id);
    if (!appointment) {
      return null;
    }

    this.ensureCanManage(user, appointment);

    const normalized = Math.max(0, Math.round(waitTime));
    return this.appointmentRepository.update(id, { waitTime: normalized });
  }

  private publishAvailabilityChange(clinicId: string): void {
    if (!this.clinicAvailabilityPublisher) {
      return;
    }

    void this.clinicAvailabilityPublisher
      .notifyClinicAvailabilityChanged(clinicId)
      .catch((error: unknown) => {
        logWarn('Failed to broadcast clinic availability change', {
          clinicId,
          error: error instanceof Error ? error.message : error,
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
}
