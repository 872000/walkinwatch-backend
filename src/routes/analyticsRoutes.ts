import { Router } from 'express';

import type { AnalyticsController } from '../controllers/analyticsController';
import { authMiddleware } from '../middleware/authMiddleware';
import type AuthService from '../services/authService';

export class AnalyticsRoutes {
  private router: Router;
  private analyticsController: AnalyticsController;
  private authService: AuthService;

  constructor(analyticsController: AnalyticsController, authService: AuthService) {
    this.router = Router();
    this.analyticsController = analyticsController;
    this.authService = authService;
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.use(authMiddleware(this.authService));

    /**
     * @swagger
     * /api/analytics/clinics/{clinicId}/metrics:
     *   get:
     *     security:
     *       - bearerAuth: []
     *     tags:
     *       - Analytics
     *     summary: Get clinic metrics
     *     parameters:
     *       - in: path
     *         name: clinicId
     *         required: true
     *         schema:
     *           type: string
     *       - in: query
     *         name: startDate
     *         required: true
     *         schema:
     *           type: string
     *           format: date
     *       - in: query
     *         name: endDate
     *         required: true
     *         schema:
     *           type: string
     *           format: date
     *     responses:
     *       200:
     *         description: Clinic metrics retrieved successfully
     *       400:
     *         description: Invalid request parameters
     *       401:
     *         description: Unauthorized
     */
    this.router.get(
      '/clinics/:clinicId/metrics',
      this.analyticsController.getClinicMetrics.bind(this.analyticsController),
    );

    /**
     * @swagger
     * /api/analytics/clinics/{clinicId}/daily-metrics:
     *   get:
     *     security:
     *       - bearerAuth: []
     *     tags:
     *       - Analytics
     *     summary: Get clinic daily metrics
     *     parameters:
     *       - in: path
     *         name: clinicId
     *         required: true
     *         schema:
     *           type: string
     *       - in: query
     *         name: date
     *         required: true
     *         schema:
     *           type: string
     *           format: date
     *     responses:
     *       200:
     *         description: Daily metrics retrieved successfully
     *       400:
     *         description: Invalid request parameters
     *       401:
     *         description: Unauthorized
     */
    this.router.get(
      '/clinics/:clinicId/daily-metrics',
      this.analyticsController.getDailyMetrics.bind(this.analyticsController),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
} 