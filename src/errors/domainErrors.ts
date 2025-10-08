/**
 * Domain-specific error types for better error handling
 */

export enum ErrorCode {
  // Authentication errors
  INVALID_CREDENTIALS = 'AUTH_001',
  TOKEN_EXPIRED = 'AUTH_002',
  TOKEN_INVALID = 'AUTH_003',
  UNAUTHORIZED = 'AUTH_004',
  SESSION_EXPIRED = 'AUTH_005',

  // Validation errors
  VALIDATION_FAILED = 'VAL_001',
  INVALID_INPUT = 'VAL_002',
  MISSING_REQUIRED_FIELD = 'VAL_003',
  INVALID_FORMAT = 'VAL_004',

  // Business logic errors
  RESOURCE_NOT_FOUND = 'BUS_001',
  RESOURCE_ALREADY_EXISTS = 'BUS_002',
  OPERATION_NOT_ALLOWED = 'BUS_003',
  QUOTA_EXCEEDED = 'BUS_004',
  CONFLICT = 'BUS_005',

  // Database errors
  DATABASE_ERROR = 'DB_001',
  CONNECTION_ERROR = 'DB_002',
  QUERY_ERROR = 'DB_003',
  TRANSACTION_ERROR = 'DB_004',

  // External service errors
  EXTERNAL_SERVICE_ERROR = 'EXT_001',
  NETWORK_ERROR = 'EXT_002',
  TIMEOUT_ERROR = 'EXT_003',

  // System errors
  INTERNAL_SERVER_ERROR = 'SYS_001',
  SERVICE_UNAVAILABLE = 'SYS_002',
  CONFIGURATION_ERROR = 'SYS_003',
}

export interface ErrorDetails {
  field?: string;
  constraint?: string;
  value?: unknown;
  [key: string]: unknown;
}

export abstract class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly statusCode: number,
    public readonly details?: ErrorDetails
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details,
      timestamp: new Date().toISOString(),
    };
  }
}

// Authentication errors
export class InvalidCredentialsError extends DomainError {
  constructor(message = 'Invalid credentials provided') {
    super(ErrorCode.INVALID_CREDENTIALS, message, 401);
  }
}

export class TokenExpiredError extends DomainError {
  constructor(message = 'Token has expired') {
    super(ErrorCode.TOKEN_EXPIRED, message, 401);
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'Unauthorized access') {
    super(ErrorCode.UNAUTHORIZED, message, 401);
  }
}

// Validation errors
export class ValidationError extends DomainError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCode.VALIDATION_FAILED, message, 400, details);
  }
}

export class MissingFieldError extends DomainError {
  constructor(field: string) {
    super(
      ErrorCode.MISSING_REQUIRED_FIELD,
      `Missing required field: ${field}`,
      400,
      { field }
    );
  }
}

// Business logic errors
export class ResourceNotFoundError extends DomainError {
  constructor(resource: string, id?: string) {
    const message = id
      ? `${resource} with id ${id} not found`
      : `${resource} not found`;
    super(ErrorCode.RESOURCE_NOT_FOUND, message, 404, { resource, id });
  }
}

export class ResourceAlreadyExistsError extends DomainError {
  constructor(resource: string, field?: string, value?: unknown) {
    const message = field
      ? `${resource} with ${field}=${value} already exists`
      : `${resource} already exists`;
    super(ErrorCode.RESOURCE_ALREADY_EXISTS, message, 409, {
      resource,
      field,
      value,
    });
  }
}

export class OperationNotAllowedError extends DomainError {
  constructor(operation: string, reason?: string) {
    const message = reason
      ? `Operation '${operation}' not allowed: ${reason}`
      : `Operation '${operation}' not allowed`;
    super(ErrorCode.OPERATION_NOT_ALLOWED, message, 403, { operation, reason });
  }
}

// Database errors
export class DatabaseError extends DomainError {
  constructor(message: string, originalError?: Error) {
    super(ErrorCode.DATABASE_ERROR, message, 500, {
      originalError: originalError?.message,
    });
  }
}

// System errors
export class InternalServerError extends DomainError {
  constructor(message = 'Internal server error occurred') {
    super(ErrorCode.INTERNAL_SERVER_ERROR, message, 500);
  }
}

export class ServiceUnavailableError extends DomainError {
  constructor(service?: string) {
    const message = service
      ? `Service '${service}' is temporarily unavailable`
      : 'Service temporarily unavailable';
    super(ErrorCode.SERVICE_UNAVAILABLE, message, 503, { service });
  }
}

// Error type guards
export const isAuthenticationError = (error: unknown): error is DomainError => {
  return error instanceof DomainError && error.code.startsWith('AUTH_');
};

export const isValidationError = (error: unknown): error is DomainError => {
  return error instanceof DomainError && error.code.startsWith('VAL_');
};

export const isBusinessError = (error: unknown): error is DomainError => {
  return error instanceof DomainError && error.code.startsWith('BUS_');
};

export const isDatabaseError = (error: unknown): error is DomainError => {
  return error instanceof DomainError && error.code.startsWith('DB_');
};

export const isSystemError = (error: unknown): error is DomainError => {
  return error instanceof DomainError && error.code.startsWith('SYS_');
};