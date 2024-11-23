import { config as dotenvConfig } from 'dotenv';
import Joi from 'joi';
import path from 'path';

import { SERVICE_NAME } from '@walkinwatch/common/constants';
import { EnvConfig } from '@walkinwatch/common/types';

dotenvConfig({ path: path.resolve(__dirname, '../.env') });

const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  GATEWAY_REST_HOST: Joi.string().default('localhost'),
  GATEWAY_REST_PORT: Joi.number().default(3000),
  GATEWAY_REST_PATH: Joi.string().default('/api'),

  GATEWAY_WS_HOST: Joi.string().default('localhost'),
  GATEWAY_WS_PORT: Joi.number().default(3001),
  GATEWAY_WS_PATH: Joi.string().default('/ws'),

  MONGO_HOST: Joi.string().default('localhost'),
  MONGO_PORT: Joi.number().default(27017),
  MONGO_DATABASE: Joi.string().default('walkinwatch-test'),

  ALLOWED_ORIGINS: Joi.string().default('*'),
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRES_IN: Joi.string().required(),
})
  .unknown()
  .required();

const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

export const envConfig: EnvConfig = {
  env: envVars.NODE_ENV as 'development' | 'production' | 'test',
  allowedOrigins: envVars.ALLOWED_ORIGINS as string,
  jwt: {
    secret: envVars.JWT_SECRET as string,
    expiresIn: envVars.JWT_EXPIRES_IN as string,
  },
  mongo: {
    host: envVars.MONGO_HOST as string,
    port: envVars.MONGO_PORT as number,
    database: envVars.MONGO_DATABASE as string,
  },
  host: {
    [SERVICE_NAME.GATEWAY_REST]: envVars.GATEWAY_REST_HOST as string,
    [SERVICE_NAME.GATEWAY_WS]: envVars.GATEWAY_WS_HOST as string,
  },
  port: {
    [SERVICE_NAME.GATEWAY_REST]: envVars.GATEWAY_REST_PORT as number,
    [SERVICE_NAME.GATEWAY_WS]: envVars.GATEWAY_WS_PORT as number,
  },
  path: {
    [SERVICE_NAME.GATEWAY_REST]: envVars.GATEWAY_REST_PATH as string,
    [SERVICE_NAME.GATEWAY_WS]: envVars.GATEWAY_WS_PATH as string,
  },
};

