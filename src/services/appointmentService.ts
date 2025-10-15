import type { AppointmentDTO, AppointmentStatus, CreateAppointmentDTO, UpdateAppointmentDTO, UserDTO } from '@walkinwatch/common/types';
import { MongoServerError } from 'mongodb';

import { ConflictError } from '../errors/conflictError';
import { ForbiddenError } from '../errors/forbiddenError';
import { ValidationError } from '../errors/validationError';
import type { AppointmentRepository } from '../repositories/appointmentRepository';

import type { ClinicService } from './clinicService';

const MANAGE_ROLES = ['ADMIN', 'STAFF'];
const DUPLICATE_APPOINTMENT_MESSAGE = 'You already have an active appointment at this time.';

export class AppointmentService {
  constructor(
    private appointmentRepository: AppointmentRepository,
    private clinicService: ClinicService,
  ) {}

  private hasManageRole(user: UserDTO): boolean {
    return user.roles?.some((role) => MANAGE_ROLES.includes(role.toUpperCase())) ?? false;
  }

  private parseStartTime(startTime: string | Date): Date {
    const parsed = startTime instanceof Date ? startTime : new Date(startTime);
    if (Number.isNaN(parsed.getTime())) {
      throw new ValidationError('Invalid start time. Provide an ISO-8601 timestamp.');
    }
    return parsed;
  }

  private ensureFuture(startTime: string | Date) {
    const parsed = this.parseStartTime(startTime);
    if (parsed.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new ValidationError('Start time must be in the future (with five-minute grace).');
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

    const parsedStartTime = this.parseStartTime(data.startTime);
    this.ensureFuture(parsedStartTime);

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

    return {
      ...appointment,
      patientId: appointment.patientId ?? patientId,
      patientName: appointment.patientName ?? derivedPatientName ?? undefined,
    };
  }

  public async getClinicAppointments(clinicId: string, user: UserDTO): Promise<AppointmentDTO[]> {
    await this.clinicService.ensureClinicExists(clinicId);

    if (this.hasManageRole(user)) {
      return this.appointmentRepository.findByClinicId(clinicId);
    }

    if (!user.id) {
      return [];
    }

    return this.appointmentRepository.findByClinicIdForUser(clinicId, user.id);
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
    }

    const bookingOwnerId = effectivePatientId ?? appointment.createdBy;

    try {
      return await this.appointmentRepository.update(id, normalizedUpdates, bookingOwnerId);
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

    return this.appointmentRepository.update(id, updates);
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
}
