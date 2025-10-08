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
  LLM_PROVIDER: Joi.string().valid('gemini', 'openai', 'local').default('gemini'),
  LLM_ALLOW_FALLBACK: Joi.boolean().truthy('true').truthy('1').falsy('false').falsy('0').default(true),
  GEMINI_API_KEY: Joi.string().allow('').default(''),
  LLM_GEMINI_MODEL: Joi.string().default('gemini-1.5-flash'),
  OPENAI_API_KEY: Joi.string().allow('').default(''),
  OPENAI_BASE_URL: Joi.string().uri().default('https://api.openai.com/v1'),
  LLM_OPENAI_MODEL: Joi.string().default('gpt-4o-mini'),
  LLM_LOCAL_BASE_URL: Joi.string().uri().default('http://127.0.0.1:11434'),
  LLM_LOCAL_MODEL: Joi.string().default('llama3.1:8b'),
  LLM_DEFAULT_PROFILE: Joi.string().default('default'),
  DEVTOOLS_ENABLED: Joi.boolean().truthy('true').truthy('1').falsy('false').falsy('0').empty('').default(!isProduction),
  DEVTOOLS_DEFAULT_USER_EMAIL: Joi.string().email({ tlds: { allow: false } }).empty('').default('devtools@walkinwatch.test'),
  DEVTOOLS_DEFAULT_USER_NAME: Joi.string().empty('').default('Devtools User'),
  DEVTOOLS_DEFAULT_USER_ROLES: Joi.string().empty('').default('ADMIN'),
  DEVTOOLS_DEFAULT_USER_PASSWORD: Joi.string().empty('').default('devtools-pass'),
  DEVTOOLS_DEFAULT_USER_IS_ADMIN: Joi.boolean().truthy('true').truthy('1').falsy('false').falsy('0').empty('').default(true),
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
  llm: {
    provider: envVars.LLM_PROVIDER as EnvConfig['llm']['provider'],
    allowFallback: envVars.LLM_ALLOW_FALLBACK as boolean,
    defaultProfile: envVars.LLM_DEFAULT_PROFILE as string,
    gemini: {
      apiKey: envVars.GEMINI_API_KEY as string,
      model: envVars.LLM_GEMINI_MODEL as string,
    },
    openai: {
      apiKey: envVars.OPENAI_API_KEY as string,
      baseUrl: envVars.OPENAI_BASE_URL as string,
      model: envVars.LLM_OPENAI_MODEL as string,
    },
    local: {
      baseUrl: envVars.LLM_LOCAL_BASE_URL as string,
      model: envVars.LLM_LOCAL_MODEL as string,
    },
  },
};

export const devtoolsConfig = {
  enabled: envVars.DEVTOOLS_ENABLED as boolean,
  defaultUser: {
    email: envVars.DEVTOOLS_DEFAULT_USER_EMAIL as string,
    name: envVars.DEVTOOLS_DEFAULT_USER_NAME as string,
    roles: (envVars.DEVTOOLS_DEFAULT_USER_ROLES as string)
      .split(',')
      .map(role => role.trim())
      .filter(role => role.length > 0),
    password: envVars.DEVTOOLS_DEFAULT_USER_PASSWORD as string,
    isAdmin: envVars.DEVTOOLS_DEFAULT_USER_IS_ADMIN as boolean,
  },
};
