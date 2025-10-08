import {
  AppointmentDTO,
  AppointmentStatus,
  CreateAppointmentDTO,
  UpdateAppointmentDTO,
  UserDTO,
} from '@walkinwatch/common/types';

import { ForbiddenError } from '../errors/forbiddenError';
import { ValidationError } from '../errors/validationError';
import { AppointmentRepository } from '../repositories/appointmentRepository';

const MANAGE_ROLES = ['ADMIN', 'STAFF'];

export class AppointmentService {
  constructor(private appointmentRepository: AppointmentRepository) {}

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
    const hasRole = user.roles?.some((role) => MANAGE_ROLES.includes(role));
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

  public async createAppointment(
    data: CreateAppointmentDTO,
    user: UserDTO,
  ): Promise<AppointmentDTO> {
    if (!data.patientName?.trim()) {
      throw new ValidationError('Patient name is required');
    }
    if (!data.provider?.trim()) {
      throw new ValidationError('Provider is required');
    }
    if (!data.reason?.trim()) {
      throw new ValidationError('Reason is required');
    }

    this.ensureFuture(data.startTime);

    return this.appointmentRepository.create({
      ...data,
      durationMinutes: data.durationMinutes ?? 30,
      createdBy: user.id,
    });
  }

  public async getClinicAppointments(clinicId: string): Promise<AppointmentDTO[]> {
    return this.appointmentRepository.findByClinicId(clinicId);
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

    if (updates.startTime) {
      this.ensureFuture(updates.startTime);
    }

    return this.appointmentRepository.update(id, updates);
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
