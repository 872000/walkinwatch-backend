import cors from 'cors';
import express from 'express';
import { Db } from 'mongodb';
import swaggerUi from 'swagger-ui-express';

import { swaggerSpec } from '@/config/swagger';
import { errorHandler } from '@/middleware/errorHandler';
import { router } from '@/routes';
import { SERVICE_NAME } from '@walkinwatch/common/constants';
import { EnvConfig } from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';

import { AnalyticsController } from './controllers/analyticsController';
import { UserRepository } from './repositories';
import { AppointmentRepository } from './repositories/appointmentRepository';
import { AnalyticsRoutes } from './routes/analyticsRoutes';
import { AppointmentRoutes } from './routes/appointmentRoutes';
import { UserRoutes } from './routes/userRoutes';
import { AnalyticsService } from './services/analyticsService';
import { AppointmentService } from './services/appointmentService';
import AuthService from './services/authService';
import WebSocketManager from './websockets/websocketManager';

class App {
  private logger: Logger;
  private envConfig: EnvConfig;
  private expressApp: express.Application;
  private websocketManager: WebSocketManager;
  private db: Db;
  private userRepository: UserRepository;
  private authService: AuthService;
  private appointmentRepository: AppointmentRepository;
  private appointmentService: AppointmentService;
  private analyticsService: AnalyticsService;

  constructor(envConfig: EnvConfig, db: Db) {
    this.logger = new Logger('output/app.log', ['App'], process.env.NODE_ENV !== 'production' || false);
    this.envConfig = envConfig;
    this.db = db;
    this.userRepository = new UserRepository(this.db);
    this.authService = new AuthService(this.userRepository, envConfig.jwt.secret, envConfig.jwt.expiresIn);
    this.expressApp = express();
    this.websocketManager = new WebSocketManager(this.authService, envConfig);
    this.appointmentRepository = new AppointmentRepository(this.db);
    this.appointmentService = new AppointmentService(this.appointmentRepository);
    this.analyticsService = new AnalyticsService(this.appointmentRepository);

    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    const userRoutes = new UserRoutes(this.userRepository, this.authService);
    const appointmentRoutes = new AppointmentRoutes(this.appointmentService, this.authService);
    const analyticsController = new AnalyticsController(this.analyticsService);
    const analyticsRoutes = new AnalyticsRoutes(analyticsController, this.authService);

    this.expressApp.use(express.json());
    this.expressApp.use(express.urlencoded({ extended: true }));
    this.expressApp.use(
      cors({
        origin: this.envConfig.allowedOrigins?.split(',') || '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        credentials: true,
      }),
    );
    
    this.expressApp.use('/api', router);
    this.expressApp.use('/api/users', userRoutes.getRouter());
    this.expressApp.use('/api/appointments', appointmentRoutes.getRouter());
    this.expressApp.use('/api/analytics', analyticsRoutes.getRouter());
    this.expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    this.expressApp.use(errorHandler);
  }

  public start(): void {
    this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
      this.logger.system(`REST server is running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`, [], process.env.NODE_ENV !== 'production' || false);
    });
  }
}



export default App; 