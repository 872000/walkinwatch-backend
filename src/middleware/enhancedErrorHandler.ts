import { Request, Response, NextFunction } from 'express';
import { Logger } from '@walkinwatch/common/utils';
import { DomainError, InternalServerError } from '../errors/domainErrors';

const logger = new Logger('errorHandler', ['ErrorHandler']);

interface ErrorResponse {
  error: {
    name: string;
    code?: string;
    message: string;
    statusCode: number;
    details?: unknown;
    timestamp: string;
    requestId?: string;
    path?: string;
    method?: string;
  };
}

/**
 * Enhanced error handler middleware with comprehensive error handling
 */
export function enhancedErrorHandler(
  error: Error | DomainError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Generate request ID if not present
  const requestId = req.headers['x-request-id'] as string ||
    `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  // Log error with context
  const errorMessage = `Request error: ${error.message} | Method: ${req.method} | Path: ${req.path} | IP: ${req.ip} | RequestId: ${requestId}`;
  const errorTags = ['HTTP_ERROR', req.method];

  if (error instanceof DomainError) {
    errorTags.push(error.code);
  }

  logger.error(errorMessage, errorTags);

  // Handle domain errors
  if (error instanceof DomainError) {
    const response: ErrorResponse = {
      error: {
        name: error.name,
        code: error.code,
        message: error.message,
        statusCode: error.statusCode,
        details: error.details,
        timestamp: new Date().toISOString(),
        requestId,
        path: req.path,
        method: req.method,
      },
    };

    res.status(error.statusCode).json(response);
    return;
  }

  // Handle MongoDB errors
  if (error.name === 'MongoError' || error.name === 'MongoServerError') {
    const mongoError = error as any;

    // Handle duplicate key error
    if (mongoError.code === 11000) {
      const field = Object.keys(mongoError.keyPattern || {})[0];
      const response: ErrorResponse = {
        error: {
          name: 'ValidationError',
          code: 'VAL_005',
          message: `Duplicate value for field: ${field}`,
          statusCode: 409,
          details: {
            field,
            value: mongoError.keyValue?.[field],
          },
          timestamp: new Date().toISOString(),
          requestId,
          path: req.path,
          method: req.method,
        },
      };

      res.status(409).json(response);
      return;
    }

    // Handle validation errors
    if (mongoError.name === 'ValidationError') {
      const response: ErrorResponse = {
        error: {
          name: 'ValidationError',
          code: 'VAL_001',
          message: 'Validation failed',
          statusCode: 400,
          details: mongoError.errors,
          timestamp: new Date().toISOString(),
          requestId,
          path: req.path,
          method: req.method,
        },
      };

      res.status(400).json(response);
      return;
    }
  }

  // Handle syntax errors (malformed JSON)
  if (error instanceof SyntaxError && 'body' in error) {
    const response: ErrorResponse = {
      error: {
        name: 'ValidationError',
        code: 'VAL_004',
        message: 'Invalid JSON in request body',
        statusCode: 400,
        timestamp: new Date().toISOString(),
        requestId,
        path: req.path,
        method: req.method,
      },
    };

    res.status(400).json(response);
    return;
  }

  // Default to internal server error
  const internalError = new InternalServerError(
    process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : error.message
  );

  const response: ErrorResponse = {
    error: {
      name: internalError.name,
      code: internalError.code,
      message: internalError.message,
      statusCode: internalError.statusCode,
      ...(process.env.NODE_ENV !== 'production' && {
        details: {
          originalError: error.message,
          stack: error.stack,
        },
      }),
      timestamp: new Date().toISOString(),
      requestId,
      path: req.path,
      method: req.method,
    },
  };

  res.status(internalError.statusCode).json(response);
}

/**
 * Async error wrapper to catch async errors in route handlers
 */
export function asyncHandler<T extends Function>(fn: T): T {
  return ((req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  }) as unknown as T;
}

/**
 * Not found handler for undefined routes
 */
export function notFoundHandler(req: Request, res: Response): void {
  const response: ErrorResponse = {
    error: {
      name: 'ResourceNotFoundError',
      code: 'BUS_001',
      message: `Route ${req.method} ${req.path} not found`,
      statusCode: 404,
      timestamp: new Date().toISOString(),
      path: req.path,
      method: req.method,
    },
  };

  res.status(404).json(response);
}

/**
 * Sanitize request body for logging (remove sensitive data)
 */
function sanitizeBody(body: any): any {
  if (!body) return body;

  const sensitiveFields = ['password', 'token', 'secret', 'key', 'creditCard', 'ssn'];
  const sanitized = { ...body };

  for (const field of sensitiveFields) {
    if (field in sanitized) {
      sanitized[field] = '***REDACTED***';
    }
  }

  return sanitized;
}

/**
 * Sanitize headers for logging (remove sensitive data)
 */
function sanitizeHeaders(headers: any): any {
  if (!headers) return headers;

  const sensitiveHeaders = ['authorization', 'cookie', 'x-api-key'];
  const sanitized = { ...headers };

  for (const header of sensitiveHeaders) {
    if (header in sanitized) {
      sanitized[header] = '***REDACTED***';
    }
  }

  return sanitized;
}