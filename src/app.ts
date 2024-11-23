import cors from 'cors';
import express from 'express';
import { Db } from 'mongodb';
import swaggerUi from 'swagger-ui-express';

import { swaggerSpec } from '@/config/swagger';
import { errorHandler } from '@/middleware/errorHandler';
import { router } from '@/routes';
import { SERVICE_NAME } from '@walkinwatch/common/constants';
import { EnvConfig } from '@walkinwatch/common/types';

import { UserRoutes } from './routes/userRoutes';

class App {
  private envConfig: EnvConfig;
  private expressApp: express.Application;
  private db: Db;

  constructor(envConfig: EnvConfig, db: Db) {
    this.envConfig = envConfig;
    this.db = db;
    this.expressApp = this.configureExpressApp(envConfig);
  }

  private configureExpressApp(envConfig: EnvConfig): express.Application {
    const expressApp = express();
    const userRoutes = new UserRoutes(this.db);

    expressApp.use(express.json());
    expressApp.use(express.urlencoded({ extended: true }));
    expressApp.use(
      cors({
        origin: envConfig.allowedOrigins?.split(',') || '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        credentials: true,
      }),
    );
    
    expressApp.use('/api', router);
    expressApp.use('/api/users', userRoutes.getRouter());
    expressApp.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    expressApp.use(errorHandler);

    return expressApp;
  }

  public start(): void {
    this.expressApp.listen(this.envConfig.port[SERVICE_NAME.GATEWAY_REST], () => {
      console.log(`Server is running on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_REST]}`);
    });
  }
}



export default App; 