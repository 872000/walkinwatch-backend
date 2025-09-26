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
import { WalkInRepository } from './repositories/walkInRepository';
import { WaitTimeRepository } from './repositories/waitTimeRepository';
import { AnalyticsRoutes } from './routes/analyticsRoutes';
import { AppointmentRoutes } from './routes/appointmentRoutes';
import { WalkInRoutes } from './routes/walkInRoutes';
import { WaitTimeRoutes } from './routes/waitTimeRoutes';
import { UserRoutes } from './routes/userRoutes';
import { AnalyticsService } from './services/analyticsService';
import { AppointmentService } from './services/appointmentService';
import { WalkInService } from './services/walkInService';
import { WaitTimeService } from './services/waitTimeService';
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
  private walkInRepository: WalkInRepository;
  private waitTimeRepository: WaitTimeRepository;
  private appointmentService: AppointmentService;
  private walkInService: WalkInService;
  private waitTimeService: WaitTimeService;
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
    this.walkInRepository = new WalkInRepository(this.db);
    this.waitTimeRepository = new WaitTimeRepository(this.db);
    this.appointmentService = new AppointmentService(this.appointmentRepository);
    this.walkInService = new WalkInService(this.walkInRepository);
    this.waitTimeService = new WaitTimeService(this.waitTimeRepository);
    this.analyticsService = new AnalyticsService(this.appointmentRepository);

    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    const userRoutes = new UserRoutes(this.userRepository, this.authService);
    const appointmentRoutes = new AppointmentRoutes(this.appointmentService, this.authService);
    const walkInRoutes = new WalkInRoutes(this.walkInService, this.authService);
    const waitTimeRoutes = new WaitTimeRoutes(this.waitTimeService, this.authService);
    const analyticsController = new AnalyticsController(this.analyticsService);
    const analyticsRoutes = new AnalyticsRoutes(analyticsController, this.authService);

    this.expressApp.use(express.json());
    this.expressApp.use(express.urlencoded({ extended: true }));
    this.expressApp.use(
      cors({
        origin: (origin, callback) => {
          // Allow requests with no origin (like mobile apps or Postman)
          if (!origin) return callback(null, true);

          const allowedOrigins = this.envConfig.allowedOrigins
            ?.split(',')
            .map(o => o.trim()) || ['*'];

          if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
            callback(null, true);
          } else {
            callback(new Error('Not allowed by CORS'));
          }
        },
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        credentials: true,
        allowedHeaders: ['Content-Type', 'Authorization'],
      }),
    );
    
    this.expressApp.use('/api', router);
    this.expressApp.use('/api/users', userRoutes.getRouter());
    this.expressApp.use('/api/appointments', appointmentRoutes.getRouter());
    this.expressApp.use('/api/walk-ins', walkInRoutes.getRouter());
    this.expressApp.use('/api/wait-times', waitTimeRoutes.getRouter());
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