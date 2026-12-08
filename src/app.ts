// -------------------------
// IMPORTS
// -------------------------
import { SERVICE_NAME } from '@walkinwatch/common/constants';
import { errorHandler } from '@walkinwatch/common/errors';
import type { EnvConfig } from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';
import cors from 'cors';
import express from 'express';
import type { Db } from 'mongodb';
import swaggerUi from 'swagger-ui-express';

import { AnalyticsController } from './controllers/analyticsController';
import { ClinicController } from './controllers/clinicController';
import { DevtoolsController } from './controllers/devtoolsController';
import { startTokenFlowHub } from './realtime/tokenFlowHub';
import { UserRepository } from './repositories';
import { AppointmentRepository } from './repositories/appointmentRepository';
import { ClinicRepository } from './repositories/clinicRepository';
import { LlmLogRepository } from './repositories/llmLogRepository';
import { WaitTimeRepository } from './repositories/waitTimeRepository';
import { WalkInRepository } from './repositories/walkInRepository';
import { AnalyticsRoutes } from './routes/analyticsRoutes';
import { AppointmentRoutes } from './routes/appointmentRoutes';
import authRoutes from './routes/authRoutes';
import { ClinicRoutes } from './routes/clinicRoutes';
import { DevtoolsRoutes } from './routes/devtoolsRoutes';
import { LlmRoutes } from './routes/llmRoutes';
import patientRoutes from './routes/patientRoutes';
import { TokenRoutes } from './routes/tokenRoutes';
import { UserRoutes } from './routes/userRoutes';
import { WaitTimeRoutes } from './routes/waitTimeRoutes';
import { WalkInCleanupRoutes } from './routes/walkInCleanupRoutes';
import { WalkInRoutes } from './routes/walkInRoutes';
import { AnalyticsService } from './services/analyticsService';
import { AppointmentService } from './services/appointmentService';
import AuthService from './services/authService';
import { ClinicService } from './services/clinicService';
import { LLMService } from './services/llm/llmService';
import { EmailService } from './services/notifications/emailService';
import { QueueService } from './services/queueService';       // ⭐ REQUIRED FIX
import { WaitTimeService } from './services/waitTimeService';
import { WalkInService } from './services/walkInService';
import WebSocketManager from './websockets/websocketManager';


import { devtoolsConfig } from '@/config/env';
import { swaggerSpec } from '@/config/swagger';
import { router } from '@/routes';





// =======================================================
//                    APP CLASS
// =======================================================

class App {
  private logger: Logger;
  private envConfig: EnvConfig;
  private expressApp: express.Application;
  private websocketManager: WebSocketManager;
  private db: Db;

  // Repositories
  private userRepository: UserRepository;
  private appointmentRepository: AppointmentRepository;
  private clinicRepository: ClinicRepository;
  private walkInRepository: WalkInRepository;
  private waitTimeRepository: WaitTimeRepository;
  private llmLogRepository: LlmLogRepository;

  // Services
  private authService: AuthService;
  private appointmentService: AppointmentService;
  private clinicService: ClinicService;
  private queueService: QueueService;
  private waitTimeService: WaitTimeService;
  private walkInService: WalkInService;
  private analyticsService: AnalyticsService;
  private llmService: LLMService;
  private emailService: EmailService;


  constructor(envConfig: EnvConfig, db: Db) {
    this.logger = new Logger(
      'output/app.log',
      ['App'],
      process.env.NODE_ENV !== 'production',
    );

    this.envConfig = envConfig;
    this.db = db;

    startTokenFlowHub();

    // --------------------------------------------------
    // REPOSITORIES
    // --------------------------------------------------
    this.userRepository = new UserRepository(this.db);
    this.appointmentRepository = new AppointmentRepository(this.db);
    this.clinicRepository = new ClinicRepository(this.db);
    this.waitTimeRepository = new WaitTimeRepository(this.db);
    this.llmLogRepository = new LlmLogRepository(this.db);

    // FIXED — correct constructor (no null arg)
    this.walkInRepository = new WalkInRepository(this.db);


    // --------------------------------------------------
    // AUTH SERVICE
    // --------------------------------------------------
    this.authService = new AuthService(this.db);


    // --------------------------------------------------
    // EXPRESS
    // --------------------------------------------------
    this.expressApp = express();


    // --------------------------------------------------
    // CLINIC SERVICE
    // --------------------------------------------------
    this.clinicService = new ClinicService(
      this.clinicRepository,
      this.appointmentRepository,
      envConfig.appointments.maxDaysInAdvance,
    );


    // --------------------------------------------------
    // WEBSOCKET MANAGER
    // --------------------------------------------------
    this.websocketManager = new WebSocketManager(
      this.authService,
      this.clinicService,
      envConfig,
    );


    // --------------------------------------------------
    // QUEUE SERVICE (must be BEFORE WaitTimeService)
    // --------------------------------------------------
    this.queueService = new QueueService(
      this.walkInRepository,
      this.appointmentRepository,
    );


    // --------------------------------------------------
    // WAIT TIME SERVICE (dependent on queueService + WS)
    // --------------------------------------------------
    this.waitTimeService = new WaitTimeService(
      this.waitTimeRepository,
      this.websocketManager,
      this.queueService,
    );

    // Bind WaitTimeService into repository
    (this.walkInRepository as any).waitTimeService = this.waitTimeService;


    // --------------------------------------------------
    // WALK-IN SERVICE
    // --------------------------------------------------
    this.walkInService = new WalkInService(
      this.walkInRepository,
      this.websocketManager,
    );


    // --------------------------------------------------
    // EMAIL + LLM + ANALYTICS
    // --------------------------------------------------
    this.emailService = new EmailService(envConfig.email);
    this.llmService = new LLMService();
    this.analyticsService = new AnalyticsService(this.appointmentRepository);


    // --------------------------------------------------
    // APPOINTMENT SERVICE
    // --------------------------------------------------
    this.appointmentService = new AppointmentService(
      this.appointmentRepository,
      this.clinicService,
      this.walkInRepository,
      this.websocketManager,
      this.waitTimeService,
      undefined,
      envConfig.appointments.maxDaysInAdvance,
      this.emailService,
    );


    // --------------------------------------------------
    // ROUTES
    // --------------------------------------------------
    this.initializeRoutes();
  }


  // =======================================================
  // ROUTES
  // =======================================================
  private initializeRoutes(): void {
    const userRoutes = new UserRoutes(this.userRepository, this.authService);
    const appointmentRoutes = new AppointmentRoutes(this.appointmentService, this.authService);
    const walkInRoutes = new WalkInRoutes(this.walkInService, this.authService);
    void walkInRoutes;
    const waitTimeRoutes = new WaitTimeRoutes(this.waitTimeService, this.authService);

    const clinicController = new ClinicController(this.clinicService);
    const clinicRoutes = new ClinicRoutes(clinicController, this.authService);

    const analyticsController = new AnalyticsController(this.analyticsService);
    const analyticsRoutes = new AnalyticsRoutes(analyticsController, this.authService);

    const llmRoutes = new LlmRoutes(this.llmService, this.llmLogRepository, this.authService);

    const devtoolsController = new DevtoolsController(this.userRepository, this.authService);
    const devtoolsRoutes = new DevtoolsRoutes(devtoolsController);


    // Express middleware
    this.expressApp.use(express.json());
    this.expressApp.use(express.urlencoded({ extended: true }));
    this.expressApp.use(
      cors({
        origin: (origin, callback) => {
          const allowed = this.envConfig.allowedOrigins?.split(',').map(o => o.trim()) || [];
          if (!origin || allowed.includes(origin) || allowed.includes('*')) {
            return callback(null, true);
          }
          return callback(new Error('CORS blocked'));
        },
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
      }),
    );

    // Routes
    this.expressApp.use('/api/walk-ins', TokenRoutes(this.db));
    this.expressApp.use('/api/auth', authRoutes(this.userRepository, this.authService));
    this.expressApp.use('/api', router);

    this.expressApp.use('/api/users', userRoutes.getRouter());
    this.expressApp.use('/api/appointments', appointmentRoutes.getRouter());
    this.expressApp.use('/api/clinics', clinicRoutes.getRouter());
    this.expressApp.use('/api/wait-times', waitTimeRoutes.getRouter());
    this.expressApp.use('/api/analytics', analyticsRoutes.getRouter());
    this.expressApp.use('/api/llm', llmRoutes.getRouter());

    this.expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

    if (devtoolsConfig.enabled) {
      this.expressApp.use('/api/devtools', devtoolsRoutes.getRouter());
    }

    this.expressApp.get('/ping', (_, res) => res.send('pong'));

    //here:
    this.expressApp.use('/api/walk-ins', WalkInCleanupRoutes(this.db));

    this.expressApp.use(errorHandler);
    this.expressApp.use('/api/patient', patientRoutes);
  }


  // =======================================================
  // START SERVER
  // =======================================================
  public start(): void {
    this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
      this.logger.system(
        `✅ REST server running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`,
        [],
        process.env.NODE_ENV !== 'production',
      );
    });
  }
}

export default App;
