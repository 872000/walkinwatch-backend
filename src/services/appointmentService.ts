import {
  AppointmentDTO,
  UserDTO,
} from '@walkinwatch/common/types';

import { ForbiddenError } from '../errors/forbiddenError';
import { ValidationError } from '../errors/validationError';
import { AppointmentRepository } from '../repositories/appointmentRepository';

export class AppointmentService {
  constructor(private appointmentRepository: AppointmentRepository) {}

  private validateAppointment(date: Date, timeSlot: string): Date {
    const timeFormat24h = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    const timeFormat12h = /^(1[0-2]|0?[1-9]):[0-5][0-9]\s*(AM|PM|am|pm)$/;
    
    if (!timeSlot.match(timeFormat24h) && !timeSlot.match(timeFormat12h)) {
      throw new ValidationError('Invalid time slot format. Use either 24-hour format (e.g., "14:30") or 12-hour format (e.g., "2:30 PM")');
    }

    const appointmentDateTime = new Date(date);
    const [hours, minutes] = this.parseTimeSlot(timeSlot);
    appointmentDateTime.setHours(hours, minutes, 0, 0);

    const currentDateTime = new Date();
    
    if (appointmentDateTime < currentDateTime) {
        throw new ValidationError('Cannot book appointments in the past');
    }

    return appointmentDateTime;
  }

  private parseTimeSlot(timeSlot: string): [number, number] {
    let hours: number;
    let minutes: number;

    if (timeSlot.toLowerCase().includes('am') || timeSlot.toLowerCase().includes('pm')) {
        // 12-hour format
        const [time, period] = timeSlot.split(/\s+/);
        const [h, m] = time.split(':').map(Number);
        hours = h;
        minutes = m;
        
        if (period.toLowerCase() === 'pm' && hours !== 12) {
            hours += 12;
        } else if (period.toLowerCase() === 'am' && hours === 12) {
            hours = 0;
        }
    } else {
        // 24-hour format
        const [h, m] = timeSlot.split(':').map(Number);
        hours = h;
        minutes = m;
    }

    return [hours, minutes];
  }

  public async createAppointment(
    appointmentData: Omit<AppointmentDTO, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
    user: UserDTO
  ): Promise<AppointmentDTO> {
    const validatedDateTime = this.validateAppointment(appointmentData.date, appointmentData.timeSlot);

    const appointment = await this.appointmentRepository.create({
      ...appointmentData,
      date: validatedDateTime,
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

  public async checkIn(appointmentId: string, userId: string): Promise<AppointmentDTO> {
    const appointment = await this.appointmentRepository.findById(appointmentId);
    
    if (!appointment) {
      throw new Error('Appointment not found');
    }
    
    if (appointment.userId !== userId) {
      throw new ForbiddenError('Not authorized to check in for this appointment');
    }

    const updatedAppointment = await this.appointmentRepository.update(appointmentId, {
      checkInTime: new Date()
    });

    if (!updatedAppointment) {
      throw new Error('Failed to update appointment');
    }

    return updatedAppointment;
  }

  public async startService(appointmentId: string): Promise<AppointmentDTO> {
    const appointment = await this.appointmentRepository.findById(appointmentId);
    
    if (!appointment) {
      throw new Error('Appointment not found');
    }

    const serviceStartTime = new Date();
    const waitTime = appointment.checkInTime 
      ? Math.floor((serviceStartTime.getTime() - appointment.checkInTime.getTime()) / (1000 * 60))
      : 0;

    const updatedAppointment = await this.appointmentRepository.update(appointmentId, {
      serviceStartTime,
      waitTime,
      status: 'COMPLETED'
    });

    if (!updatedAppointment) {
      throw new Error('Failed to update appointment');
    }

    return updatedAppointment;
  }

  public async setWaitTime(
    appointmentId: string, 
    waitTime: number = 30, 
    user: UserDTO,
    force: boolean = false
  ): Promise<AppointmentDTO> {
    const appointment = await this.appointmentRepository.findById(appointmentId);
    
    if (!appointment) {
      throw new Error('Appointment not found');
    }

    if (!user.roles?.includes('ADMIN')) {
      throw new ForbiddenError('Only administrators can set wait times');
    }

    let checkInTime: Date;
    if (!appointment.checkInTime || force) {
      checkInTime = this.combineDateTime(appointment.date, appointment.timeSlot);
    } else {
      checkInTime = appointment.checkInTime;
    }
    
    const serviceStartTime = new Date(checkInTime);
    serviceStartTime.setMinutes(serviceStartTime.getMinutes() + waitTime);

    const updatedAppointment = await this.appointmentRepository.update(appointmentId, {
      checkInTime,
      serviceStartTime,
      waitTime,
      status: 'COMPLETED'
    });

    if (!updatedAppointment) {
      throw new Error('Failed to update appointment');
    }

    return updatedAppointment;
  }

  private combineDateTime(date: Date, timeSlot: string): Date {
    const [hours, minutes] = this.parseTimeSlot(timeSlot);
    const combinedDateTime = new Date(date);
    combinedDateTime.setHours(hours, minutes, 0, 0);
    return combinedDateTime;
  }
} 