import { SERVICE_NAME } from '@walkinwatch/common/constants';
import type { EnvConfig } from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';
import cors from 'cors';
import express from 'express';
import type { Db } from 'mongodb';
import swaggerUi from 'swagger-ui-express';


import { AnalyticsController } from './controllers/analyticsController';
import { ClinicController } from './controllers/clinicController';
import { DevtoolsController } from './controllers/devtoolsController';
import { UserRepository } from './repositories';
import { AppointmentRepository } from './repositories/appointmentRepository';
import { ClinicRepository } from './repositories/clinicRepository';
import { LlmLogRepository } from './repositories/llmLogRepository';
import { WaitTimeRepository } from './repositories/waitTimeRepository';
import { WalkInRepository } from './repositories/walkInRepository';
import { AnalyticsRoutes } from './routes/analyticsRoutes';
import { AppointmentRoutes } from './routes/appointmentRoutes';
import { ClinicRoutes } from './routes/clinicRoutes';
import { DevtoolsRoutes } from './routes/devtoolsRoutes';
import { LlmRoutes } from './routes/llmRoutes';
import { UserRoutes } from './routes/userRoutes';
import { WaitTimeRoutes } from './routes/waitTimeRoutes';
import { WalkInRoutes } from './routes/walkInRoutes';
import { AnalyticsService } from './services/analyticsService';
import { AppointmentService } from './services/appointmentService';
import AuthService from './services/authService';
import { ClinicService } from './services/clinicService';
import { LLMService } from './services/llm/llmService';
import { EmailService } from './services/notifications/emailService';
import { WaitTimeService } from './services/waitTimeService';
import { WalkInService } from './services/walkInService';
import WebSocketManager from './websockets/websocketManager';

import { devtoolsConfig } from '@/config/env';
import { swaggerSpec } from '@/config/swagger';
import { errorHandler } from '@/middleware/errorHandler';
import { router } from '@/routes';


class App {
  private logger: Logger;
  private envConfig: EnvConfig;
  private expressApp: express.Application;
  private websocketManager: WebSocketManager;
  private db: Db;
  private userRepository: UserRepository;
  private authService: AuthService;
  private appointmentRepository: AppointmentRepository;
  private clinicRepository: ClinicRepository;
  private walkInRepository: WalkInRepository;
  private waitTimeRepository: WaitTimeRepository;
  private appointmentService: AppointmentService;
  private clinicService: ClinicService;
  private walkInService: WalkInService;
  private waitTimeService: WaitTimeService;
  private analyticsService: AnalyticsService;
  private llmLogRepository: LlmLogRepository;
  private llmService: LLMService;
  private emailService: EmailService;

  constructor(envConfig: EnvConfig, db: Db) {
    this.logger = new Logger('output/app.log', ['App'], process.env.NODE_ENV !== 'production' || false);
    this.envConfig = envConfig;
    this.db = db;
    this.userRepository = new UserRepository(this.db);
    this.authService = new AuthService(this.userRepository, envConfig.jwt.secret, envConfig.jwt.expiresIn);
    this.expressApp = express();
    this.appointmentRepository = new AppointmentRepository(this.db);
    this.clinicRepository = new ClinicRepository(this.db);
    this.walkInRepository = new WalkInRepository(this.db);
    this.waitTimeRepository = new WaitTimeRepository(this.db);
    this.clinicService = new ClinicService(
      this.clinicRepository,
      this.appointmentRepository,
      envConfig.appointments.maxDaysInAdvance,
    );
    this.walkInService = new WalkInService(this.walkInRepository);
    this.waitTimeService = new WaitTimeService(this.waitTimeRepository);
    this.analyticsService = new AnalyticsService(this.appointmentRepository);
    this.llmLogRepository = new LlmLogRepository(this.db);
    this.llmService = new LLMService();
    this.websocketManager = new WebSocketManager(this.authService, this.clinicService, envConfig);
    this.emailService = new EmailService(envConfig.email);
    this.appointmentService = new AppointmentService(
      this.appointmentRepository,
      this.clinicService,
      this.websocketManager,
      envConfig.appointments.maxDaysInAdvance,
      this.emailService,
    );

    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    const userRoutes = new UserRoutes(this.userRepository, this.authService);
    const appointmentRoutes = new AppointmentRoutes(this.appointmentService, this.authService);
    const walkInRoutes = new WalkInRoutes(this.walkInService, this.authService);
    const waitTimeRoutes = new WaitTimeRoutes(this.waitTimeService, this.authService);
    const clinicController = new ClinicController(this.clinicService);
    const clinicRoutes = new ClinicRoutes(clinicController, this.authService);
    const analyticsController = new AnalyticsController(this.analyticsService);
    const analyticsRoutes = new AnalyticsRoutes(analyticsController, this.authService);
    const llmRoutes = new LlmRoutes(this.llmService, this.llmLogRepository, this.authService);
    const devtoolsController = new DevtoolsController(this.userRepository, this.authService);
    const devtoolsRoutes = new DevtoolsRoutes(devtoolsController);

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
    this.expressApp.use('/api/clinics', clinicRoutes.getRouter());
    this.expressApp.use('/api/walk-ins', walkInRoutes.getRouter());
    this.expressApp.use('/api/wait-times', waitTimeRoutes.getRouter());
    this.expressApp.use('/api/analytics', analyticsRoutes.getRouter());
    this.expressApp.use('/api/llm', llmRoutes.getRouter());
    if (devtoolsConfig.enabled) {
      this.expressApp.use('/api/devtools', devtoolsRoutes.getRouter());
    }
    this.expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    this.expressApp.use(errorHandler);
  }

  public start(): void {
    this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
      void this.logger.system(
        `REST server is running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`,
        [],
        process.env.NODE_ENV !== 'production' || false,
      );
    });
  }
}



export default App; 
