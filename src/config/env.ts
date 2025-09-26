import { config as dotenvConfig } from 'dotenv';
import Joi from 'joi';
import path from 'path';

import { SERVICE_NAME } from '@walkinwatch/common/constants';
import { EnvConfig } from '@walkinwatch/common/types';

dotenvConfig({ path: path.resolve(__dirname, '../../.env') });

// Determine environment for conditional validation
const currentEnv = process.env.NODE_ENV || 'development';
const isProduction = currentEnv === 'production';
const isDevelopment = currentEnv === 'development';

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
  // JWT_SECRET: Required in production, optional with default in development
  JWT_SECRET: isProduction
    ? Joi.string().required()
    : Joi.string().default('dev-secret-CHANGE-IN-PRODUCTION-' + Math.random().toString(36).substring(7)),
  JWT_EXPIRES_IN: Joi.string().default('7d'),
})
  .unknown()
  .required();

const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

// Security warnings for development defaults
if (isDevelopment && !process.env.JWT_SECRET) {
  console.warn('⚠️  WARNING: Using default JWT_SECRET for development.');
  console.warn('⚠️  Never use this in production! Set JWT_SECRET environment variable.');
}

if (isProduction && process.env.JWT_SECRET?.includes('dev-secret')) {
  throw new Error('SECURITY ERROR: Cannot use development JWT_SECRET in production!');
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
