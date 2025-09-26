import { AppointmentDTO } from '@walkinwatch/common/types';

import { AppointmentRepository } from '../repositories/appointmentRepository';

interface DailyMetrics {
  date: string;
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  averageWaitTime: number;
  peakHours: { hour: number; count: number }[];
}

interface ClinicMetrics {
  clinicId: string;
  dailyMetrics: DailyMetrics[];
  weeklyTrends: {
    busyDays: string[];
    averageWaitTime: number;
    cancellationRate: number;
  };
}

export class AnalyticsService {
  constructor(private appointmentRepository: AppointmentRepository) {}

  private calculatePeakHours(appointments: AppointmentDTO[]): { hour: number; count: number }[] {
    const hourCounts = new Map<number, number>();
    
    appointments.forEach(appointment => {
      const hour = appointment.startTime instanceof Date ? appointment.startTime.getHours() : new Date(appointment.startTime).getHours();
      hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
    });

    return Array.from(hourCounts.entries())
      .map(([hour, count]) => ({ hour, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3); // Top 3 peak hours
  }

  private calculateAverageWaitTime(appointments: AppointmentDTO[]): number {
    const completedAppointments = appointments.filter(
      app => app.status === 'COMPLETED' && app.checkInTime && app.serviceStartTime
    );

    if (completedAppointments.length === 0) {
      return 0;
    }

    const totalWaitTime = completedAppointments.reduce((sum: number, appointment: AppointmentDTO) => {
      const waitTimeInMinutes = appointment.serviceStartTime && appointment.checkInTime
        ? Math.floor((appointment.serviceStartTime.getTime() - appointment.checkInTime.getTime()) / (1000 * 60))
        : 0;
      return sum + waitTimeInMinutes;
    }, 0);

    return Math.round(totalWaitTime / completedAppointments.length);
  }

  public async getClinicMetrics(clinicId: string, startDate: Date, endDate: Date): Promise<ClinicMetrics> {
    const appointments = await this.appointmentRepository.findByClinicIdAndDateRange(
      clinicId,
      startDate,
      endDate
    );

    const dailyMetrics = new Map<string, DailyMetrics>();
    
    for (let i = 0; i < appointments.length; i++) {
      const appointment = appointments[i];
      const dateKey = (appointment.startTime instanceof Date ? appointment.startTime : new Date(appointment.startTime)).toISOString().split('T')[0];
      
      if (!dailyMetrics.has(dateKey)) {
        dailyMetrics.set(dateKey, {
          date: dateKey,
          totalAppointments: 0,
          completedAppointments: 0,
          cancelledAppointments: 0,
          averageWaitTime: 0,
          peakHours: []
        });
      }

      const metrics = dailyMetrics.get(dateKey);
      if (!metrics) {
        console.error(`Metrics not found for date ${dateKey}`);
        continue;
      }

      metrics.totalAppointments = (metrics.totalAppointments || 0) + 1;
      
      if (appointment.status) {
        if (appointment.status === 'COMPLETED') {
          metrics.completedAppointments = (metrics.completedAppointments || 0) + 1;
        } else if (appointment.status === 'CANCELLED') {
          metrics.cancelledAppointments = (metrics.cancelledAppointments || 0) + 1;
        }
      }
    }

    const entries = Array.from(dailyMetrics.entries());
    for (let i = 0; i < entries.length; i++) {
      const [dateKey, metrics] = entries[i];
      const dailyAppointments = appointments.filter(
        (app: AppointmentDTO) => (app.startTime instanceof Date ? app.startTime : new Date(app.startTime)).toISOString().split('T')[0] === dateKey
      );
      metrics.averageWaitTime = this.calculateAverageWaitTime(dailyAppointments);
      metrics.peakHours = this.calculatePeakHours(dailyAppointments);
    }

    const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 3600 * 24));
    const totalAppointments = appointments.length;
    const cancelledAppointments = appointments.filter(a => a.status === 'CANCELLED').length;
    const overallAverageWaitTime = this.calculateAverageWaitTime(appointments);

    const appointmentsByDay = new Map<string, number>();
    appointments.forEach((appointment) => {
      const ref = appointment.startTime instanceof Date ? appointment.startTime : new Date(appointment.startTime);
      const day = ref.toLocaleDateString('en-US', { weekday: 'long' });
      appointmentsByDay.set(day, (appointmentsByDay.get(day) || 0) + 1);
    });

    const busyDays = Array.from(appointmentsByDay.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([day]) => day);

    return {
      clinicId,
      dailyMetrics: Array.from(dailyMetrics.values()),
      weeklyTrends: {
        busyDays,
        averageWaitTime: overallAverageWaitTime,
        cancellationRate: (cancelledAppointments / totalAppointments) * 100
      }
    };
  }
} 