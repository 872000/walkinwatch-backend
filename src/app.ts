// //version #1 :


// import { SERVICE_NAME } from '@walkinwatch/common/constants';
// import type { EnvConfig } from '@walkinwatch/common/types';
// import { Logger } from '@walkinwatch/common/utils';
// import cors from 'cors';
// import express from 'express';
// import type { Db } from 'mongodb';
// import swaggerUi from 'swagger-ui-express';


// import { AnalyticsController } from './controllers/analyticsController';
// import { ClinicController } from './controllers/clinicController';
// import { DevtoolsController } from './controllers/devtoolsController';
// import { UserRepository } from './repositories';
// import { AppointmentRepository } from './repositories/appointmentRepository';
// import { ClinicRepository } from './repositories/clinicRepository';
// import { LlmLogRepository } from './repositories/llmLogRepository';
// import { WaitTimeRepository } from './repositories/waitTimeRepository';
// import { WalkInRepository } from './repositories/walkInRepository';
// import { AnalyticsRoutes } from './routes/analyticsRoutes';
// import { AppointmentRoutes } from './routes/appointmentRoutes';
// import { ClinicRoutes } from './routes/clinicRoutes';
// import { DevtoolsRoutes } from './routes/devtoolsRoutes';
// import { LlmRoutes } from './routes/llmRoutes';
// import { UserRoutes } from './routes/userRoutes';
// import { WaitTimeRoutes } from './routes/waitTimeRoutes';
// import { WalkInRoutes } from './routes/walkInRoutes';
// import { AnalyticsService } from './services/analyticsService';
// import { AppointmentService } from './services/appointmentService';
// import AuthService from './services/authService';
// import { ClinicService } from './services/clinicService';
// import { LLMService } from './services/llm/llmService';
// import { EmailService } from './services/notifications/emailService';
// import { WaitTimeService } from './services/waitTimeService';
// import { WalkInService } from './services/walkInService';
// import WebSocketManager from './websockets/websocketManager';

// import { devtoolsConfig } from '@/config/env';
// import { swaggerSpec } from '@/config/swagger';
// import { errorHandler } from '@/middleware/errorHandler';
// import { router } from '@/routes';


// // ✅ New import
// import { TokenRoutes } from './routes/tokenRoutes';

// // // ✅ New import
// import { AuthRoutes } from "./routes/authRoutes";

// class App {
//   private logger: Logger;
//   private envConfig: EnvConfig;
//   private expressApp: express.Application;
//   private websocketManager: WebSocketManager;
//   private db: Db;
//   private userRepository: UserRepository;
//   private authService: AuthService;
//   private appointmentRepository: AppointmentRepository;
//   private clinicRepository: ClinicRepository;
//   private walkInRepository: WalkInRepository;
//   private waitTimeRepository: WaitTimeRepository;
//   private appointmentService: AppointmentService;
//   private clinicService: ClinicService;
//   private walkInService: WalkInService;
//   private waitTimeService: WaitTimeService;
//   private analyticsService: AnalyticsService;
//   private llmLogRepository: LlmLogRepository;
//   private llmService: LLMService;
//   private emailService: EmailService;

//   constructor(envConfig: EnvConfig, db: Db) {
//     this.logger = new Logger('output/app.log', ['App'], process.env.NODE_ENV !== 'production' || false);
//     this.envConfig = envConfig;
//     this.db = db;

//     this.userRepository = new UserRepository(this.db);
//     this.authService = new AuthService(this.userRepository, envConfig.jwt.secret, envConfig.jwt.expiresIn);

//     this.expressApp = express();
//     //new line
//     this.expressApp.use("/api/auth", AuthRoutes(this.userRepository, this.authService));
//     this.appointmentRepository = new AppointmentRepository(this.db);
//     this.clinicRepository = new ClinicRepository(this.db);
//     this.walkInRepository = new WalkInRepository(this.db);
//     this.waitTimeRepository = new WaitTimeRepository(this.db);
//     this.clinicService = new ClinicService(
//       this.clinicRepository,
//       this.appointmentRepository,
//       envConfig.appointments.maxDaysInAdvance
//     );
//     this.walkInService = new WalkInService(this.walkInRepository);
//     this.waitTimeService = new WaitTimeService(this.waitTimeRepository);
//     this.analyticsService = new AnalyticsService(this.appointmentRepository);
//     this.llmLogRepository = new LlmLogRepository(this.db);
//     this.llmService = new LLMService();
//     this.websocketManager = new WebSocketManager(this.authService, this.clinicService, envConfig);
//     this.emailService = new EmailService(envConfig.email);
//     this.appointmentService = new AppointmentService(
//       this.appointmentRepository,
//       this.clinicService,
//       this.websocketManager,
//       envConfig.appointments.maxDaysInAdvance,
//       this.emailService
//     );

//     this.initializeRoutes();
//     this.logger.system("✅ WalkInRoutes loaded at /api/walk-ins", []);

//   }

//   private initializeRoutes(): void {
//     const userRoutes = new UserRoutes(this.userRepository, this.authService);
//     const appointmentRoutes = new AppointmentRoutes(this.appointmentService, this.authService);
//     const walkInRoutes = new WalkInRoutes(this.walkInService, this.authService);
//     const waitTimeRoutes = new WaitTimeRoutes(this.waitTimeService, this.authService);
//     const clinicController = new ClinicController(this.clinicService);
//     const clinicRoutes = new ClinicRoutes(clinicController, this.authService);
//     const analyticsController = new AnalyticsController(this.analyticsService);
//     const analyticsRoutes = new AnalyticsRoutes(analyticsController, this.authService);
//     const llmRoutes = new LlmRoutes(this.llmService, this.llmLogRepository, this.authService);
//     const devtoolsController = new DevtoolsController(this.userRepository, this.authService);
//     const devtoolsRoutes = new DevtoolsRoutes(devtoolsController);

//     this.expressApp.use(express.json());
//     this.expressApp.use(express.urlencoded({ extended: true }));

//     // this.expressApp.use(
//     //   cors({
//     //     origin: (origin, callback) => {
//     //       const allowedOrigins = this.envConfig.allowedOrigins?.split(',').map(o => o.trim()) || [];
//     //       if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
//     //         return callback(null, true);
//     //       }
//     //       this.logger.warn(`Blocked CORS request from: ${origin}`);
//     //       return callback(new Error('Not allowed by CORS'));
//     //     },
//     //     methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
//     //     allowedHeaders: ['Content-Type', 'Authorization'],
//     //     credentials: true,
//     //   })
//     // );

//     //Made a change here:

//     // ✅ Simpler CORS setup — allows local frontend
//       this.expressApp.use(
//         cors({
//           origin: "http://localhost:5173",
//           credentials: true,
//         })
//       );



//     this.expressApp.use('/api', router);
//     this.expressApp.use('/api/users', userRoutes.getRouter());
//     this.expressApp.use('/api/appointments', appointmentRoutes.getRouter());
//     this.expressApp.use('/api/clinics', clinicRoutes.getRouter());
//     this.expressApp.use('/api/wait-times', waitTimeRoutes.getRouter());
//     this.expressApp.use('/api/analytics', analyticsRoutes.getRouter());
//     this.expressApp.use('/api/llm', llmRoutes.getRouter());
//     this.expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

//     // ✅ Place your TokenRoutes *after* everything else
//     // this.expressApp.use('/api/walk-ins', TokenRoutes(this.db));

//     this.expressApp.use('/api/walk-ins', walkInRoutes.getRouter());


//     // // ✅ Pass database instance into TokenRoutes
//     // this.expressApp.use('/api/walk-ins', TokenRoutes(this.db));

//     // this.expressApp.use('/api', router);
//     // this.expressApp.use('/api/users', userRoutes.getRouter());
//     // this.expressApp.use('/api/appointments', appointmentRoutes.getRouter());
//     // this.expressApp.use('/api/clinics', clinicRoutes.getRouter());
//     // this.expressApp.use('/api/wait-times', waitTimeRoutes.getRouter());
//     // this.expressApp.use('/api/analytics', analyticsRoutes.getRouter());
//     // this.expressApp.use('/api/llm', llmRoutes.getRouter());
//     // this.expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

//     if (devtoolsConfig.enabled) {
//       this.expressApp.use('/api/devtools', devtoolsRoutes.getRouter());
//     }

//     this.expressApp.use(errorHandler);
//         this.expressApp.get('/ping', (req, res) => {
//       res.send('pong');
//     });

//   }

//   public start(): void {
//     this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
//       void this.logger.system(
//         `REST server is running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`,
//         [],
//         process.env.NODE_ENV !== 'production' || false
//       );
//     });
//   }
// }

// export default App;

// #Version 2:

// import { SERVICE_NAME } from '@walkinwatch/common/constants';
// import type { EnvConfig } from '@walkinwatch/common/types';
// import { Logger } from '@walkinwatch/common/utils';
// import cors from 'cors';
// import express from 'express';
// import type { Db } from 'mongodb';
// import swaggerUi from 'swagger-ui-express';


// import { AnalyticsController } from './controllers/analyticsController';
// import { ClinicController } from './controllers/clinicController';
// import { DevtoolsController } from './controllers/devtoolsController';
// import { UserRepository } from './repositories';
// import { AppointmentRepository } from './repositories/appointmentRepository';
// import { ClinicRepository } from './repositories/clinicRepository';
// import { LlmLogRepository } from './repositories/llmLogRepository';
// import { WaitTimeRepository } from './repositories/waitTimeRepository';
// import { WalkInRepository } from './repositories/walkInRepository';
// import { AnalyticsRoutes } from './routes/analyticsRoutes';
// import { AppointmentRoutes } from './routes/appointmentRoutes';
// import { ClinicRoutes } from './routes/clinicRoutes';
// import { DevtoolsRoutes } from './routes/devtoolsRoutes';
// import { LlmRoutes } from './routes/llmRoutes';
// import { UserRoutes } from './routes/userRoutes';
// import { WaitTimeRoutes } from './routes/waitTimeRoutes';
// import { WalkInRoutes } from './routes/walkInRoutes';
// import { AnalyticsService } from './services/analyticsService';
// import { AppointmentService } from './services/appointmentService';
// import AuthService from './services/authService';
// import { ClinicService } from './services/clinicService';
// import { LLMService } from './services/llm/llmService';
// import { EmailService } from './services/notifications/emailService';
// import { WaitTimeService } from './services/waitTimeService';
// import { WalkInService } from './services/walkInService';
// import WebSocketManager from './websockets/websocketManager';

// import { devtoolsConfig } from '@/config/env';
// import { swaggerSpec } from '@/config/swagger';
// import { errorHandler } from '@/middleware/errorHandler';
// import { router } from '@/routes';

// //Making a new change here :

// import { TokenRoutes } from "./routes/tokenRoutes";

// class App {
//   private logger: Logger;
//   private envConfig: EnvConfig;
//   private expressApp: express.Application;
//   private websocketManager: WebSocketManager;
//   private db: Db;
//   private userRepository: UserRepository;
//   private authService: AuthService;
//   private appointmentRepository: AppointmentRepository;
//   private clinicRepository: ClinicRepository;
//   private walkInRepository: WalkInRepository;
//   private waitTimeRepository: WaitTimeRepository;
//   private appointmentService: AppointmentService;
//   private clinicService: ClinicService;
//   private walkInService: WalkInService;
//   private waitTimeService: WaitTimeService;
//   private analyticsService: AnalyticsService;
//   private llmLogRepository: LlmLogRepository;
//   private llmService: LLMService;
//   private emailService: EmailService;

//   constructor(envConfig: EnvConfig, db: Db) {
//     this.logger = new Logger('output/app.log', ['App'], process.env.NODE_ENV !== 'production' || false);
//     this.envConfig = envConfig;
//     this.db = db;

//     this.userRepository = new UserRepository(this.db);
//     this.authService = new AuthService(this.userRepository, envConfig.jwt.secret, envConfig.jwt.expiresIn);
//     this.expressApp = express();
//     this.appointmentRepository = new AppointmentRepository(this.db);
//     this.clinicRepository = new ClinicRepository(this.db);
//     this.walkInRepository = new WalkInRepository(this.db);
//     this.waitTimeRepository = new WaitTimeRepository(this.db);
//     this.clinicService = new ClinicService(
//       this.clinicRepository,
//       this.appointmentRepository,
//       envConfig.appointments.maxDaysInAdvance,
//     );
//     this.walkInService = new WalkInService(this.walkInRepository);
//     this.waitTimeService = new WaitTimeService(this.waitTimeRepository);
//     this.analyticsService = new AnalyticsService(this.appointmentRepository);
//     this.llmLogRepository = new LlmLogRepository(this.db);
//     this.llmService = new LLMService();
//     this.websocketManager = new WebSocketManager(this.authService, this.clinicService, envConfig);
//     this.emailService = new EmailService(envConfig.email);
//     this.appointmentService = new AppointmentService(
//       this.appointmentRepository,
//       this.clinicService,
//       this.websocketManager,
//       envConfig.appointments.maxDaysInAdvance,
//       this.emailService,
//     );

//     this.initializeRoutes();
//   }

//   private initializeRoutes(): void {
//     const userRoutes = new UserRoutes(this.userRepository, this.authService);
//     const appointmentRoutes = new AppointmentRoutes(this.appointmentService, this.authService);
//     const walkInRoutes = new WalkInRoutes(this.walkInService, this.authService);
//     const waitTimeRoutes = new WaitTimeRoutes(this.waitTimeService, this.authService);
//     const clinicController = new ClinicController(this.clinicService);
//     const clinicRoutes = new ClinicRoutes(clinicController, this.authService);
//     const analyticsController = new AnalyticsController(this.analyticsService);
//     const analyticsRoutes = new AnalyticsRoutes(analyticsController, this.authService);
//     const llmRoutes = new LlmRoutes(this.llmService, this.llmLogRepository, this.authService);
//     const devtoolsController = new DevtoolsController(this.userRepository, this.authService);
//     const devtoolsRoutes = new DevtoolsRoutes(devtoolsController);

//     this.expressApp.use(express.json());
//     this.expressApp.use(express.urlencoded({ extended: true }));
//     this.expressApp.use(
//         cors({
//           origin: (origin, callback) => {
//             // Always allow if the origin matches configured or is missing (like Postman)
//             const allowedOrigins = this.envConfig.allowedOrigins
//               ?.split(',')
//               .map(o => o.trim()) || [];

//             if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
//               return callback(null, true);
//             }

//             // Log blocked origins to help debugging
//             this.logger.warn(`Blocked CORS request from: ${origin}`);
//             return callback(new Error('Not allowed by CORS'));
//           },
//           methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
//           allowedHeaders: ['Content-Type', 'Authorization'],
//           credentials: true,
//         })
//       );

//     // this.expressApp.use(
//     //   cors({
//     //     origin: (origin, callback) => {
//     //       // Allow requests with no origin (like mobile apps or Postman)
//     //       if (!origin) return callback(null, true);

//     //       const allowedOrigins = this.envConfig.allowedOrigins
//     //         ?.split(',')
//     //         .map(o => o.trim()) || ['*'];

//     //       if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
//     //         callback(null, true);
//     //       } else {
//     //         callback(new Error('Not allowed by CORS'));
//     //       }
//     //     },
//     //     methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
//     //     credentials: true,
//     //     allowedHeaders: ['Content-Type', 'Authorization'],
//     //   }),
//     // );

//     //Making a new change here :
//     this.expressApp.use("/api/walk-ins", TokenRoutes);
    
//     this.expressApp.use('/api', router);
//     this.expressApp.use('/api/users', userRoutes.getRouter());
//     this.expressApp.use('/api/appointments', appointmentRoutes.getRouter());
//     this.expressApp.use('/api/clinics', clinicRoutes.getRouter());
//     this.expressApp.use('/api/walk-ins', walkInRoutes.getRouter());
//     this.expressApp.use('/api/wait-times', waitTimeRoutes.getRouter());
//     this.expressApp.use('/api/analytics', analyticsRoutes.getRouter());
//     this.expressApp.use('/api/llm', llmRoutes.getRouter());
//     if (devtoolsConfig.enabled) {
//       this.expressApp.use('/api/devtools', devtoolsRoutes.getRouter());
//     }
//     this.expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
//     this.expressApp.use(errorHandler);
//   }

//   public start(): void {
//     this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
//       void this.logger.system(
//         `REST server is running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`,
//         [],
//         process.env.NODE_ENV !== 'production' || false,
//       );
//     });
//   }
// }



// export default App; 

//Version #3 :


// import { SERVICE_NAME } from '@walkinwatch/common/constants';
// import type { EnvConfig } from '@walkinwatch/common/types';
// import { Logger } from '@walkinwatch/common/utils';
// import cors from 'cors';
// import express from 'express';
// import type { Db } from 'mongodb';
// import swaggerUi from 'swagger-ui-express';

// import { AnalyticsController } from './controllers/analyticsController';
// import { ClinicController } from './controllers/clinicController';
// import { DevtoolsController } from './controllers/devtoolsController';
// import { UserRepository } from './repositories';
// import { AppointmentRepository } from './repositories/appointmentRepository';
// import { ClinicRepository } from './repositories/clinicRepository';
// import { LlmLogRepository } from './repositories/llmLogRepository';
// import { WaitTimeRepository } from './repositories/waitTimeRepository';
// import { WalkInRepository } from './repositories/walkInRepository';
// import { AnalyticsRoutes } from './routes/analyticsRoutes';
// import { AppointmentRoutes } from './routes/appointmentRoutes';
// import { ClinicRoutes } from './routes/clinicRoutes';
// import { DevtoolsRoutes } from './routes/devtoolsRoutes';
// import { LlmRoutes } from './routes/llmRoutes';
// import { UserRoutes } from './routes/userRoutes';
// import { WaitTimeRoutes } from './routes/waitTimeRoutes';
// import { WalkInRoutes } from './routes/walkInRoutes';
// import { AnalyticsService } from './services/analyticsService';
// import { AppointmentService } from './services/appointmentService';
// import AuthService from './services/authService';
// import { ClinicService } from './services/clinicService';
// import { LLMService } from './services/llm/llmService';
// import { EmailService } from './services/notifications/emailService';
// import { WaitTimeService } from './services/waitTimeService';
// import { WalkInService } from './services/walkInService';
// import WebSocketManager from './websockets/websocketManager';

// import { devtoolsConfig } from '@/config/env';
// import { swaggerSpec } from '@/config/swagger';
// import { errorHandler } from '@/middleware/errorHandler';
// import { router } from '@/routes';

// // ✅ Custom routes
// import { TokenRoutes } from './routes/tokenRoutes';
// import authRoutes from './routes/authRoutes';



// class App {
//   private logger: Logger;
//   private envConfig: EnvConfig;
//   private expressApp: express.Application;
//   private websocketManager: WebSocketManager;
//   private db: Db;
//   private userRepository: UserRepository;
//   private authService: AuthService;
//   private appointmentRepository: AppointmentRepository;
//   private clinicRepository: ClinicRepository;
//   private walkInRepository: WalkInRepository;
//   private waitTimeRepository: WaitTimeRepository;
//   private appointmentService: AppointmentService;
//   private clinicService: ClinicService;
//   private walkInService: WalkInService;
//   private waitTimeService: WaitTimeService;
//   private analyticsService: AnalyticsService;
//   private llmLogRepository: LlmLogRepository;
//   private llmService: LLMService;
//   private emailService: EmailService;

//   constructor(envConfig: EnvConfig, db: Db) {
//     this.logger = new Logger('output/app.log', ['App'], process.env.NODE_ENV !== 'production' || false);
//     this.envConfig = envConfig;
//     this.db = db;

//     // Initialize services and repositories
//     this.userRepository = new UserRepository(this.db);
//     this.authService = new AuthService(this.db);

//     this.expressApp = express();
//     this.appointmentRepository = new AppointmentRepository(this.db);
//     this.clinicRepository = new ClinicRepository(this.db);
//     this.walkInRepository = new WalkInRepository(this.db);
//     this.waitTimeRepository = new WaitTimeRepository(this.db);
//     this.clinicService = new ClinicService(
//       this.clinicRepository,
//       this.appointmentRepository,
//       envConfig.appointments.maxDaysInAdvance
//     );
//     this.walkInService = new WalkInService(this.walkInRepository);
//     this.waitTimeService = new WaitTimeService(this.waitTimeRepository);
//     this.analyticsService = new AnalyticsService(this.appointmentRepository);
//     this.llmLogRepository = new LlmLogRepository(this.db);
//     this.llmService = new LLMService();
//     this.websocketManager = new WebSocketManager(this.authService, this.clinicService, envConfig);
//     this.emailService = new EmailService(envConfig.email);
//     this.appointmentService = new AppointmentService(
//       this.appointmentRepository,
//       this.clinicService,
//       this.websocketManager,
//       envConfig.appointments.maxDaysInAdvance,
//       this.emailService
//     );

//     this.initializeRoutes();
//   }

//   private initializeRoutes(): void {
//     const userRoutes = new UserRoutes(this.userRepository, this.authService);
//     const appointmentRoutes = new AppointmentRoutes(this.appointmentService, this.authService);
//     const walkInRoutes = new WalkInRoutes(this.walkInService, this.authService);
//     const waitTimeRoutes = new WaitTimeRoutes(this.waitTimeService, this.authService);
//     const clinicController = new ClinicController(this.clinicService);
//     const clinicRoutes = new ClinicRoutes(clinicController, this.authService);
//     const analyticsController = new AnalyticsController(this.analyticsService);
//     const analyticsRoutes = new AnalyticsRoutes(analyticsController, this.authService);
//     const llmRoutes = new LlmRoutes(this.llmService, this.llmLogRepository, this.authService);
//     const devtoolsController = new DevtoolsController(this.userRepository, this.authService);
//     const devtoolsRoutes = new DevtoolsRoutes(devtoolsController);

//     // ✅ Middleware
//     this.expressApp.use(express.json());
    
//     this.expressApp.use(express.urlencoded({ extended: true }));
//     this.expressApp.use(
//       cors({
//         origin: (origin, callback) => {
//           const allowedOrigins = this.envConfig.allowedOrigins?.split(',').map(o => o.trim()) || [];
//           if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
//             return callback(null, true);
//           }
//           this.logger.warn(`Blocked CORS request from: ${origin}`);
//           return callback(new Error('Not allowed by CORS'));
//         },
//         methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
//         allowedHeaders: ['Content-Type', 'Authorization'],
//         credentials: true,
//       })
//     );

//     // ✅ Register routes
//     // this.expressApp.use('/api/auth', authRoutes);               // <--- new route for /api/auth/me
//     this.expressApp.use('/api/walk-ins', TokenRoutes(this.db)); // <--- existing token logic

//     this.expressApp.use('/api/auth', authRoutes(this.userRepository, this.authService));


//     this.expressApp.use('/api', router);
//     this.expressApp.use('/api/users', userRoutes.getRouter());
//     this.expressApp.use('/api/appointments', appointmentRoutes.getRouter());
//     this.expressApp.use('/api/clinics', clinicRoutes.getRouter());
//     this.expressApp.use('/api/wait-times', waitTimeRoutes.getRouter());
//     this.expressApp.use('/api/analytics', analyticsRoutes.getRouter());
//     this.expressApp.use('/api/llm', llmRoutes.getRouter());
//     this.expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

//     if (devtoolsConfig.enabled) {
//       this.expressApp.use('/api/devtools', devtoolsRoutes.getRouter());
//     }

//     this.expressApp.use(errorHandler);

//     this.expressApp.get('/ping', (req, res) => res.send('pong'));
//   }

//   public start(): void {
//     this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
//       this.logger.system(
//         `✅ REST server running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`,
//         [],
//         process.env.NODE_ENV !== 'production' || false
//       );
//     });
//   }
// }

// export default App;


//Version #4 :


// import { SERVICE_NAME } from '@walkinwatch/common/constants';
// import type { EnvConfig } from '@walkinwatch/common/types';
// import { Logger } from '@walkinwatch/common/utils';
// import cors from 'cors';
// import express from 'express';
// import type { Db } from 'mongodb';
// import swaggerUi from 'swagger-ui-express';

// import { AnalyticsController } from './controllers/analyticsController';
// import { ClinicController } from './controllers/clinicController';
// import { DevtoolsController } from './controllers/devtoolsController';
// import { UserRepository } from './repositories';
// import { AppointmentRepository } from './repositories/appointmentRepository';
// import { ClinicRepository } from './repositories/clinicRepository';
// import { LlmLogRepository } from './repositories/llmLogRepository';
// import { WaitTimeRepository } from './repositories/waitTimeRepository';
// import { WalkInRepository } from './repositories/walkInRepository';
// import { AnalyticsRoutes } from './routes/analyticsRoutes';
// import { AppointmentRoutes } from './routes/appointmentRoutes';
// import { ClinicRoutes } from './routes/clinicRoutes';
// import { DevtoolsRoutes } from './routes/devtoolsRoutes';
// import { LlmRoutes } from './routes/llmRoutes';
// import { UserRoutes } from './routes/userRoutes';
// import { WaitTimeRoutes } from './routes/waitTimeRoutes';
// import { WalkInRoutes } from './routes/walkInRoutes';
// import { AnalyticsService } from './services/analyticsService';
// import { AppointmentService } from './services/appointmentService';
// import AuthService from './services/authService';
// import { ClinicService } from './services/clinicService';
// import { LLMService } from './services/llm/llmService';
// import { EmailService } from './services/notifications/emailService';
// import { WaitTimeService } from './services/waitTimeService';
// import { WalkInService } from './services/walkInService';
// import WebSocketManager from './websockets/websocketManager';

// import { devtoolsConfig } from '@/config/env';
// import { swaggerSpec } from '@/config/swagger';
// import { errorHandler } from '@/middleware/errorHandler';
// import { router } from '@/routes';

// // ✅ Custom routes
// import { TokenRoutes } from './routes/tokenRoutes';
// import authRoutes from './routes/authRoutes';

// class App {
//   private logger: Logger;
//   private envConfig: EnvConfig;
//   private expressApp: express.Application;
//   private websocketManager: WebSocketManager;
//   private db: Db;
//   private userRepository: UserRepository;
//   private authService: AuthService;
//   private appointmentRepository: AppointmentRepository;
//   private clinicRepository: ClinicRepository;
//   private walkInRepository: WalkInRepository;
//   private waitTimeRepository: WaitTimeRepository;
//   private appointmentService: AppointmentService;
//   private clinicService: ClinicService;
//   private walkInService: WalkInService;
//   private waitTimeService: WaitTimeService;
//   private analyticsService: AnalyticsService;
//   private llmLogRepository: LlmLogRepository;
//   private llmService: LLMService;
//   private emailService: EmailService;

//   constructor(envConfig: EnvConfig, db: Db) {
//     this.logger = new Logger('output/app.log', ['App'], process.env.NODE_ENV !== 'production' || false);
//     this.envConfig = envConfig;
//     this.db = db;

//     // ✅ Initialize services and repositories
//     this.userRepository = new UserRepository(this.db);
//     this.authService = new AuthService(this.db);
//     this.expressApp = express();

//     this.appointmentRepository = new AppointmentRepository(this.db);
//     this.clinicRepository = new ClinicRepository(this.db);
//     this.walkInRepository = new WalkInRepository(this.db);
//     this.waitTimeRepository = new WaitTimeRepository(this.db);

//     this.clinicService = new ClinicService(
//       this.clinicRepository,
//       this.appointmentRepository,
//       envConfig.appointments.maxDaysInAdvance
//     );
//     this.walkInService = new WalkInService(this.walkInRepository);
//     this.waitTimeService = new WaitTimeService(this.waitTimeRepository);
//     this.analyticsService = new AnalyticsService(this.appointmentRepository);
//     this.llmLogRepository = new LlmLogRepository(this.db);
//     this.llmService = new LLMService();
//     this.websocketManager = new WebSocketManager(this.authService, this.clinicService, envConfig);
//     this.emailService = new EmailService(envConfig.email);
//     this.appointmentService = new AppointmentService(
//       this.appointmentRepository,
//       this.clinicService,
//       this.websocketManager,
//       envConfig.appointments.maxDaysInAdvance,
//       this.emailService
//     );

//     this.initializeRoutes();
//   }

//   private initializeRoutes(): void {
//     const userRoutes = new UserRoutes(this.userRepository, this.authService);
//     const appointmentRoutes = new AppointmentRoutes(this.appointmentService, this.authService);
//     const walkInRoutes = new WalkInRoutes(this.walkInService, this.authService);
//     const waitTimeRoutes = new WaitTimeRoutes(this.waitTimeService, this.authService);
//     const clinicController = new ClinicController(this.clinicService);
//     const clinicRoutes = new ClinicRoutes(clinicController, this.authService);
//     const analyticsController = new AnalyticsController(this.analyticsService);
//     const analyticsRoutes = new AnalyticsRoutes(analyticsController, this.authService);
//     const llmRoutes = new LlmRoutes(this.llmService, this.llmLogRepository, this.authService);
//     const devtoolsController = new DevtoolsController(this.userRepository, this.authService);
//     const devtoolsRoutes = new DevtoolsRoutes(devtoolsController);

//     // ✅ Middleware setup
//     this.expressApp.use(express.json());
//     this.expressApp.use(express.urlencoded({ extended: true }));

//     this.expressApp.use(
//       cors({
//         origin: (origin, callback) => {
//           const allowedOrigins = this.envConfig.allowedOrigins?.split(',').map(o => o.trim()) || [];
//           if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
//             return callback(null, true);
//           }
//           this.logger.warn(`Blocked CORS request from: ${origin}`);
//           return callback(new Error('Not allowed by CORS'));
//         },
//         methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
//         allowedHeaders: ['Content-Type', 'Authorization'],
//         credentials: true,
//       })
//     );

//     // ✅ Register core routes
//     this.expressApp.use('/api/auth', authRoutes(this.userRepository, this.authService));
//     this.expressApp.use('/api/tokens', TokenRoutes(this.db)); // ✅ Corrected route for your frontend logic
//     this.expressApp.use('/api/walk-ins', walkInRoutes.getRouter());
//     this.expressApp.use('/api/users', userRoutes.getRouter());
//     this.expressApp.use('/api/appointments', appointmentRoutes.getRouter());
//     this.expressApp.use('/api/clinics', clinicRoutes.getRouter());
//     this.expressApp.use('/api/wait-times', waitTimeRoutes.getRouter());
//     this.expressApp.use('/api/analytics', analyticsRoutes.getRouter());
//     this.expressApp.use('/api/llm', llmRoutes.getRouter());
//     this.expressApp.use('/api', router);

//     // ✅ Swagger docs
//     this.expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

//     // ✅ Devtools (only in dev mode)
//     if (devtoolsConfig.enabled) {
//       this.expressApp.use('/api/devtools', devtoolsRoutes.getRouter());
//     }

//     // ✅ Error handler middleware
//     this.expressApp.use(errorHandler);

//     // ✅ Health check endpoint
//     this.expressApp.get('/ping', (req, res) => res.send('pong'));
//   }

//   public start(): void {
//     this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
//       this.logger.system(
//         `✅ REST server running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`,
//         [],
//         process.env.NODE_ENV !== 'production' || false
//       );
//     });
//   }
// }

// export default App;



//version 5:
import { SERVICE_NAME } from '@walkinwatch/common/constants';
import type { EnvConfig } from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';
import cors from 'cors';
import express from 'express';
import type { Db } from 'mongodb';
import swaggerUi from 'swagger-ui-express';
import "./realtime/tokenFlowHub"; 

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

import { errorHandler } from '@walkinwatch/common/errors';

import { router } from '@/routes';


import type { ErrorRequestHandler } from 'express';


// ✅ Custom route
import { TokenRoutes } from './routes/tokenRoutes';
import authRoutes from './routes/authRoutes';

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
  this.logger = new Logger(
    'output/app.log',
    ['App'],
    process.env.NODE_ENV !== 'production' || false
  );

  this.envConfig = envConfig;
  this.db = db;

  // -------------------------------------
  // REPOSITORIES
  // -------------------------------------
  this.userRepository = new UserRepository(this.db);
  this.appointmentRepository = new AppointmentRepository(this.db);
  this.clinicRepository = new ClinicRepository(this.db);
  this.walkInRepository = new WalkInRepository(this.db);
  this.waitTimeRepository = new WaitTimeRepository(this.db);
  this.llmLogRepository = new LlmLogRepository(this.db);

  // -------------------------------------
  // AUTH SERVICE
  // -------------------------------------
  this.authService = new AuthService(this.db);

  // -------------------------------------
  // EXPRESS APP
  // -------------------------------------
  this.expressApp = express();

  // -------------------------------------
  // SERVICES THAT DO NOT NEED WS YET
  // -------------------------------------
  this.clinicService = new ClinicService(
    this.clinicRepository,
    this.appointmentRepository,
    envConfig.appointments.maxDaysInAdvance
  );

    // -------------------------------------
  // CREATE WEBSOCKET MANAGER FIRST
  // (USED BY APPOINTMENTS + WALK-INS)
  // -------------------------------------
  this.websocketManager = new WebSocketManager(
    this.authService,
    this.clinicService,
    envConfig
  );

  // this.waitTimeService = new WaitTimeService(this.waitTimeRepository);
      this.waitTimeService = new WaitTimeService(
      this.waitTimeRepository,
      this.websocketManager
    );

  this.analyticsService = new AnalyticsService(this.appointmentRepository);
  this.llmService = new LLMService();
  this.emailService = new EmailService(envConfig.email);

  // -------------------------------------
  // SERVICES THAT DEPEND ON WS
  // -------------------------------------
  this.walkInService = new WalkInService(
    this.walkInRepository,
    this.websocketManager
  );

this.appointmentService = new AppointmentService(
  this.appointmentRepository,                 // AppointmentRepository
  this.clinicService,                         // ClinicService
  this.walkInRepository,                      // WalkInRepository
  this.websocketManager,                      // WebSocketManager
  undefined,                                  // clinicAvailabilityPublisher
  envConfig.appointments.maxDaysInAdvance,    // maxDaysInAdvance
  this.emailService                           // appointmentConfirmationNotifier
);



  // -------------------------------------
  // ROUTES
  // -------------------------------------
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

    // ✅ Middleware
    this.expressApp.use(express.json());
    this.expressApp.use(express.urlencoded({ extended: true }));
    this.expressApp.use(
      cors({
        origin: (origin, callback) => {
          const allowedOrigins = this.envConfig.allowedOrigins?.split(',').map(o => o.trim()) || [];
          if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
            return callback(null, true);
          }
          this.logger.warn(`Blocked CORS request from: ${origin}`);
          return callback(new Error('Not allowed by CORS'));
        },
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
      })
    );

    // ✅ Register routes (this version worked for you)
    this.expressApp.use('/api/walk-ins', TokenRoutes(this.db)); // ✅ working backend mapping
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

    this.expressApp.use(errorHandler);

    // this.expressApp.use(errorHandler as ErrorRequestHandler);

  }

  public start(): void {
    this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
      this.logger.system(
        `✅ REST server running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`,
        [],
        process.env.NODE_ENV !== 'production' || false
      );
    });
  }
}

export default App;
