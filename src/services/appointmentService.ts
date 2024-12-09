import {
  AppointmentDTO,
  UserDTO,
} from '@walkinwatch/common/types';

import { ForbiddenError } from '../errors/forbiddenError';
import { ValidationError } from '../errors/validationError';
import { AppointmentRepository } from '../repositories/appointmentRepository';

export class AppointmentService {
  constructor(private appointmentRepository: AppointmentRepository) {}

  private validateAppointment(date: Date, timeSlot: string): void {
    const currentDate = new Date();
    if (date < currentDate) {
      throw new ValidationError('Cannot book appointments in the past');
    }

    // Accept both 24-hour format (14:30) and 12-hour format (2:30 PM)
    const timeFormat24h = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    const timeFormat12h = /^(1[0-2]|0?[1-9]):[0-5][0-9]\s*(AM|PM|am|pm)$/;
    
    if (!timeSlot.match(timeFormat24h) && !timeSlot.match(timeFormat12h)) {
      throw new ValidationError('Invalid time slot format. Use either 24-hour format (e.g., "14:30") or 12-hour format (e.g., "2:30 PM")');
    }
  }

  public async createAppointment(
    appointmentData: Omit<AppointmentDTO, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
    user: UserDTO
  ): Promise<AppointmentDTO> {
    this.validateAppointment(appointmentData.date, appointmentData.timeSlot);

    const appointment = await this.appointmentRepository.create({
      ...appointmentData,
      userId: user.id,
      status: 'SCHEDULED',
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return appointment;
  }

  public async getAppointmentById(id: string, user: UserDTO): Promise<AppointmentDTO | null> {
    const appointment = await this.appointmentRepository.findById(id);
    
    if (!appointment) return null;
    
    if (appointment.userId !== user.id && !user.roles?.includes('ADMIN')) {
      throw new ForbiddenError('You do not have permission to view this appointment');
    }

    return appointment;
  }

  public async getUserAppointments(userId: string, requestUser: UserDTO): Promise<AppointmentDTO[]> {
    if (userId !== requestUser.id && !requestUser.roles?.includes('ADMIN')) {
      throw new ForbiddenError('You do not have permission to view these appointments');
    }

    return this.appointmentRepository.findByUserId(userId);
  }

  public async updateAppointment(
    id: string,
    updateData: Partial<AppointmentDTO>,
    user: UserDTO
  ): Promise<AppointmentDTO | null> {
    const appointment = await this.appointmentRepository.findById(id);
    
    if (!appointment) return null;
    
    if (appointment.userId !== user.id && !user.roles?.includes('ADMIN')) {
      throw new ForbiddenError('You do not have permission to update this appointment');
    }

    if (updateData.date || updateData.timeSlot) {
      this.validateAppointment(
        updateData.date || appointment.date,
        updateData.timeSlot || appointment.timeSlot
      );
    }

    return this.appointmentRepository.update(id, updateData);
  }

  public async cancelAppointment(id: string, user: UserDTO): Promise<AppointmentDTO | null> {
    const appointment = await this.appointmentRepository.findById(id);
    
    if (!appointment) return null;
    
    if (appointment.userId !== user.id && !user.roles?.includes('ADMIN')) {
      throw new ForbiddenError('You do not have permission to cancel this appointment');
    }

    return this.appointmentRepository.update(id, { status: 'CANCELLED' });
  }
} 