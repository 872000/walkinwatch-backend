import path from 'path';

import { SERVICE_NAME } from '@walkinwatch/common/constants';
import type { EnvConfig, StorageProviderName } from '@walkinwatch/common/types';
import { config as dotenvConfig } from 'dotenv';
import Joi from 'joi';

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
  MONGO_CONNECTION_STRING: Joi.string()
    .uri({ scheme: ['mongodb', 'mongodb+srv'] })
    .empty('')
    .default(''),
  MONGO_USERNAME: Joi.string().empty('').default(''),
  MONGO_PASSWORD: Joi.string().empty('').default(''),

  ALLOWED_ORIGINS: Joi.string().default('*'),
  // JWT_SECRET: Required in production, optional with default in development
  JWT_SECRET: isProduction
    ? Joi.string().required()
    : Joi.string().default(`dev-secret-CHANGE-IN-PRODUCTION-${  Math.random().toString(36).substring(7)}`),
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
  APPOINTMENT_MAX_DAYS_IN_ADVANCE: Joi.number().integer().min(0).default(30),
  APPOINTMENT_QUICK_SELECT_DAYS: Joi.number().integer().min(1).default(7),
  EMAIL_ENABLED: Joi.boolean().truthy('true').truthy('1').falsy('false').falsy('0').empty('').default(false),
  EMAIL_HOST: Joi.string().empty('').default(''),
  EMAIL_PORT: Joi.number().integer().min(1).max(65535).default(587),
  EMAIL_SECURE: Joi.boolean().truthy('true').truthy('1').falsy('false').falsy('0').empty('').default(false),
  EMAIL_USERNAME: Joi.string().empty('').default(''),
  EMAIL_PASSWORD: Joi.string().empty('').default(''),
  EMAIL_FROM_ADDRESS: Joi.string().email({ tlds: { allow: false } }).empty('').default('no-reply@walkinwatch.test'),
  EMAIL_FROM_NAME: Joi.string().empty('').default('Walk-In Watch'),
})
  .unknown()
  .required();

type EnvVars = {
  NODE_ENV: 'development' | 'production' | 'test';
  GATEWAY_REST_HOST: string;
  GATEWAY_REST_PORT: number;
  GATEWAY_REST_PATH: string;
  GATEWAY_WS_HOST: string;
  GATEWAY_WS_PORT: number;
  GATEWAY_WS_PATH: string;
  MONGO_HOST: string;
  MONGO_PORT: number;
  MONGO_DATABASE: string;
  MONGO_CONNECTION_STRING: string;
  MONGO_USERNAME: string;
  MONGO_PASSWORD: string;
  ALLOWED_ORIGINS: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  LLM_PROVIDER: EnvConfig['llm']['provider'];
  LLM_ALLOW_FALLBACK: boolean;
  GEMINI_API_KEY: string;
  LLM_GEMINI_MODEL: string;
  OPENAI_API_KEY: string;
  OPENAI_BASE_URL: string;
  LLM_OPENAI_MODEL: string;
  LLM_LOCAL_BASE_URL: string;
  LLM_LOCAL_MODEL: string;
  LLM_DEFAULT_PROFILE: string;
  DEVTOOLS_ENABLED: boolean;
  DEVTOOLS_DEFAULT_USER_EMAIL: string;
  DEVTOOLS_DEFAULT_USER_NAME: string;
  DEVTOOLS_DEFAULT_USER_ROLES: string;
  DEVTOOLS_DEFAULT_USER_PASSWORD: string;
  DEVTOOLS_DEFAULT_USER_IS_ADMIN: boolean;
  APPOINTMENT_MAX_DAYS_IN_ADVANCE: number;
  APPOINTMENT_QUICK_SELECT_DAYS: number;
  EMAIL_ENABLED: boolean;
  EMAIL_HOST: string;
  EMAIL_PORT: number;
  EMAIL_SECURE: boolean;
  EMAIL_USERNAME: string;
  EMAIL_PASSWORD: string;
  EMAIL_FROM_ADDRESS: string;
  EMAIL_FROM_NAME: string;
};

const validationResult = envSchema.validate(process.env, {
  abortEarly: false,
  allowUnknown: true,
});

if (validationResult.error) {
  throw new Error(`Config validation error: ${validationResult.error.message}`);
}

const envVars = validationResult.value as EnvVars;

// Security warnings for development defaults
if (isDevelopment && !process.env.JWT_SECRET) {
  console.warn('⚠️  WARNING: Using default JWT_SECRET for development.');
  console.warn('⚠️  Never use this in production! Set JWT_SECRET environment variable.');
}

if (isProduction && process.env.JWT_SECRET?.includes('dev-secret')) {
  throw new Error('SECURITY ERROR: Cannot use development JWT_SECRET in production!');
}

export const envConfig: EnvConfig = {
  env: envVars.NODE_ENV,
  allowedOrigins: envVars.ALLOWED_ORIGINS,
  jwt: {
    secret: envVars.JWT_SECRET,
    expiresIn: envVars.JWT_EXPIRES_IN,
  },
  storage: {
    provider: (process.env.STORAGE_PROVIDER as StorageProviderName) || 'local',
    bucket: process.env.STORAGE_BUCKET,
    publicBaseUrl: process.env.STORAGE_PUBLIC_BASE_URL,
    uploadPrefix: process.env.STORAGE_UPLOAD_PREFIX || 'uploads/',
    signedUrlTtlSeconds: parseInt(process.env.STORAGE_SIGNED_URL_TTL || '3600'),
    cacheControl: process.env.STORAGE_CACHE_CONTROL || 'public, max-age=31536000',
    uploadsRoot: process.env.STORAGE_UPLOADS_ROOT || 'uploads',
    credentials: process.env.STORAGE_CREDENTIALS
      ? JSON.parse(process.env.STORAGE_CREDENTIALS)
      : undefined,
  },
  session: {
    accessTokenTtlMs: parseInt(process.env.ACCESS_TOKEN_TTL_MS || '3600000'), // 1 hour
    refreshTokenTtlMs: parseInt(process.env.REFRESH_TOKEN_TTL_MS || '86400000'), // 24 hours
    idleTimeoutMs: parseInt(process.env.IDLE_TIMEOUT_MS || '900000'), // 15 minutes
  },

  mongo: {
    host: envVars.MONGO_HOST,
    port: envVars.MONGO_PORT,
    database: envVars.MONGO_DATABASE,
    connectionString: envVars.MONGO_CONNECTION_STRING || undefined,
    username: envVars.MONGO_USERNAME || undefined,
    password: envVars.MONGO_PASSWORD || undefined,
  },
  host: {
    [SERVICE_NAME.GATEWAY_REST]: envVars.GATEWAY_REST_HOST,
    [SERVICE_NAME.GATEWAY_WS]: envVars.GATEWAY_WS_HOST,
  },
  port: {
    [SERVICE_NAME.GATEWAY_REST]: envVars.GATEWAY_REST_PORT,
    [SERVICE_NAME.GATEWAY_WS]: envVars.GATEWAY_WS_PORT,
  },
  path: {
    [SERVICE_NAME.GATEWAY_REST]: envVars.GATEWAY_REST_PATH,
    [SERVICE_NAME.GATEWAY_WS]: envVars.GATEWAY_WS_PATH,
  },
  llm: {
    provider: envVars.LLM_PROVIDER,
    allowFallback: envVars.LLM_ALLOW_FALLBACK,
    defaultProfile: envVars.LLM_DEFAULT_PROFILE,
    gemini: {
      apiKey: envVars.GEMINI_API_KEY,
      model: envVars.LLM_GEMINI_MODEL,
    },
    openai: {
      apiKey: envVars.OPENAI_API_KEY,
      baseUrl: envVars.OPENAI_BASE_URL,
      model: envVars.LLM_OPENAI_MODEL,
    },
    local: {
      baseUrl: envVars.LLM_LOCAL_BASE_URL,
      model: envVars.LLM_LOCAL_MODEL,
    },
  },
  appointments: {
    maxDaysInAdvance: envVars.APPOINTMENT_MAX_DAYS_IN_ADVANCE,
    quickSelectDays: envVars.APPOINTMENT_QUICK_SELECT_DAYS,
  },
  email: {
    enabled: envVars.EMAIL_ENABLED,
    host: envVars.EMAIL_HOST,
    port: envVars.EMAIL_PORT,
    secure: envVars.EMAIL_SECURE,
    username: envVars.EMAIL_USERNAME,
    password: envVars.EMAIL_PASSWORD,
    fromAddress: envVars.EMAIL_FROM_ADDRESS,
    fromName: envVars.EMAIL_FROM_NAME,
  },
};

export const devtoolsConfig = {
  enabled: envVars.DEVTOOLS_ENABLED,
  defaultUser: {
    email: envVars.DEVTOOLS_DEFAULT_USER_EMAIL,
    name: envVars.DEVTOOLS_DEFAULT_USER_NAME,
    roles: envVars.DEVTOOLS_DEFAULT_USER_ROLES
      .split(',')
      .map(role => role.trim())
      .filter(role => role.length > 0),
    password: envVars.DEVTOOLS_DEFAULT_USER_PASSWORD,
    isAdmin: envVars.DEVTOOLS_DEFAULT_USER_IS_ADMIN,
  },
};
