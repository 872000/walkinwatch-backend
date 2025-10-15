import type { Response } from 'express';

import { ConflictError } from '../errors/conflictError';
import { DuplicateEmailError } from '../errors/duplicateEmailError';
import { ForbiddenError } from '../errors/forbiddenError';
import { ValidationError } from '../errors/validationError';

export abstract class BaseController {
  protected sendSuccess<T>(res: Response, data: T, statusCode: number = 200): Response {
    return res.status(statusCode).json({
      status: 'success',
      data,
    });
  }

  protected sendError(res: Response, error: Error): Response {
    if (error instanceof ValidationError) {
      return res.status(400).json({
        status: 'error',
        message: error.message,
      });
    }
    if (error instanceof DuplicateEmailError) {
      return res.status(409).json({
        status: 'error',
        message: error.message,
      });
    }
    if (error instanceof ConflictError) {
      return res.status(409).json({
        status: 'error',
        message: error.message,
      });
    }
    if (error instanceof ForbiddenError) {
      return res.status(403).json({
        status: 'error',
        message: error.message,
      });
    }
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error',
    });
  }

  protected sendUnauthorized(res: Response, message: string = 'Authentication required'): Response {
    return res.status(401).json({
      status: 'error',
      message,
    });
  }

  protected sendBadRequest(res: Response, message: string = 'Bad request'): Response {
    return res.status(400).json({
      status: 'error',
      message,
    });
  }

  protected sendNotFound(res: Response, message: string = 'Resource not found'): Response {
    return res.status(404).json({
      status: 'error',
      message,
    });
  }
} 
