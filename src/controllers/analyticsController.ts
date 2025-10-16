import type {
  Request,
  Response,
} from 'express';

import type { AnalyticsService } from '../services/analyticsService';

import { BaseController } from './baseController';

export class AnalyticsController extends BaseController {
  constructor(private analyticsService: AnalyticsService) {
    super();
  }

  public async getClinicMetrics(req: Request, res: Response): Promise<Response> {
    try {
      const { clinicId } = req.params;
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return this.sendBadRequest(res, 'Start date and end date are required');
      }

      const metrics = await this.analyticsService.getClinicMetrics(
        clinicId,
        new Date(startDate as string),
        new Date(endDate as string),
      );

      return this.sendSuccess(res, metrics);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async getDailyMetrics(req: Request, res: Response): Promise<Response> {
    try {
      const { clinicId } = req.params;
      const { date } = req.query;

      if (!date) {
        return this.sendBadRequest(res, 'Date is required');
      }

      const queryDate = new Date(date as string);
      const nextDay = new Date(queryDate);
      nextDay.setDate(nextDay.getDate() + 1);

      const metrics = await this.analyticsService.getClinicMetrics(
        clinicId,
        queryDate,
        nextDay,
      );

      const dailyMetric = metrics.dailyMetrics[0] || {
        date: queryDate.toISOString().split('T')[0],
        totalAppointments: 0,
        completedAppointments: 0,
        cancelledAppointments: 0,
        averageWaitTime: 0,
        peakHours: [],
      };

      return this.sendSuccess(res, { dailyMetric });
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }
} 