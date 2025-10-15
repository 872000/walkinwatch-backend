import type { Request, Response, NextFunction } from 'express';
import Joi from 'joi';

import { ValidationError } from '../errors/domainErrors';
import { validatePassword, DEFAULT_REQUIREMENTS } from '../utils/passwordValidator';

export interface ValidationSchema {
  body?: Joi.Schema;
  query?: Joi.Schema;
  params?: Joi.Schema;
  headers?: Joi.Schema;
}

/**
 * Validation middleware factory
 * Creates a middleware that validates request against provided Joi schemas
 */
export function validate(schema: ValidationSchema) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      // Validate each part of the request if schema is provided
      if (schema.body) {
        const { error, value } = schema.body.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
          convert: true,
        });

        if (error) {
          throw new ValidationError(
            'Request body validation failed',
            formatJoiErrors(error),
          );
        }

        req.body = value;
      }

      if (schema.query) {
        const { error, value } = schema.query.validate(req.query, {
          abortEarly: false,
          stripUnknown: true,
          convert: true,
        });

        if (error) {
          throw new ValidationError(
            'Query parameters validation failed',
            formatJoiErrors(error),
          );
        }

        req.query = value;
      }

      if (schema.params) {
        const { error, value } = schema.params.validate(req.params, {
          abortEarly: false,
          stripUnknown: false,
        });

        if (error) {
          throw new ValidationError(
            'Route parameters validation failed',
            formatJoiErrors(error),
          );
        }

        req.params = value;
      }

      if (schema.headers) {
        const { error, value } = schema.headers.validate(req.headers, {
          abortEarly: false,
          allowUnknown: true, // Allow additional headers
        });

        if (error) {
          throw new ValidationError(
            'Request headers validation failed',
            formatJoiErrors(error),
          );
        }

        req.headers = value;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Format Joi validation errors for better readability
 */
function formatJoiErrors(error: Joi.ValidationError): any {
  const errors: Record<string, string[]> = {};

  error.details.forEach((detail) => {
    const path = detail.path.join('.');
    if (!errors[path]) {
      errors[path] = [];
    }
    errors[path].push(detail.message);
  });

  return { fields: errors };
}

// Common validation schemas
export const commonSchemas = {
  // ID validation (MongoDB ObjectId)
  objectId: Joi.string()
    .pattern(/^[0-9a-fA-F]{24}$/)
    .message('Invalid ID format'),

  // Email validation
  email: Joi.string()
    .email()
    .lowercase()
    .trim()
    .message('Invalid email format'),

  // Password validation with enhanced security
  password: Joi.string()
    .min(8)
    .max(128)
    .custom((value, helpers) => {
      const result = validatePassword(value, DEFAULT_REQUIREMENTS);
      if (!result.isValid) {
        return helpers.error('any.invalid', {
          errors: result.errors.join('. '),
        });
      }
      return value;
    })
    .message('Password does not meet security requirements'),

  // Phone number validation
  phone: Joi.string()
    .pattern(/^\+?[1-9]\d{1,14}$/)
    .message('Invalid phone number format'),

  // Date validation
  date: Joi.date().iso(),

  clinicId: Joi.string()
    .trim()
    .pattern(/^(?!\d+$)[a-z0-9-]+$/i)
    .message('Invalid clinic identifier'),

  // Pagination
  pagination: {
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    sort: Joi.string(),
    order: Joi.string().valid('asc', 'desc').default('asc'),
  },

  // Search
  search: Joi.string().trim().min(1).max(100),
};

// Appointment validation schemas
export const appointmentSchemas = {
  create: {
    body: Joi.object({
      clinicId: commonSchemas.clinicId.required(),
      startTime: commonSchemas.date.required(),
      durationMinutes: Joi.number().integer().min(5).max(240).default(30),
      patientId: Joi.string().trim(),
      providerId: Joi.string().trim().allow(null, ''),
      reasonCode: Joi.string().trim().max(100).allow(null, ''),
      notes: Joi.string().max(1000).allow(null, ''),
      contactInfo: Joi.string().max(200).allow(null, ''),
    }),
  },

  update: {
    params: Joi.object({
      id: commonSchemas.objectId.required(),
    }),
    body: Joi.object({
      clinicId: commonSchemas.clinicId,
      startTime: commonSchemas.date,
      durationMinutes: Joi.number().integer().min(5).max(240),
      notes: Joi.string().max(1000).allow(null, ''),
      contactInfo: Joi.string().max(200).allow(null, ''),
      providerId: Joi.string().trim().allow(null, ''),
      providerName: Joi.string().trim().max(100).allow(null, ''),
      patientName: Joi.string().trim().max(100).allow(null, ''),
      reasonCode: Joi.string().trim().max(100).allow(null, ''),
      status: Joi.string()
        .valid('SCHEDULED', 'CHECKED_IN', 'IN_SESSION', 'COMPLETED', 'CANCELLED', 'NO_SHOW'),
    }).min(1), // At least one field required for update
  },

  list: {
    query: Joi.object({
      ...commonSchemas.pagination,
      status: Joi.string().valid(
        'SCHEDULED',
        'CONFIRMED',
        'IN_PROGRESS',
        'COMPLETED',
        'CANCELLED',
        'NO_SHOW',
      ),
      provider: Joi.string(),
      date: commonSchemas.date,
      dateFrom: commonSchemas.date,
      dateTo: commonSchemas.date,
      search: commonSchemas.search,
      clinicId: commonSchemas.clinicId,
    }),
  },

  getById: {
    params: Joi.object({
      id: commonSchemas.objectId.required(),
    }),
  },

  delete: {
    params: Joi.object({
      id: commonSchemas.objectId.required(),
    }),
  },

  statusUpdate: {
    params: Joi.object({
      id: commonSchemas.objectId.required(),
    }),
    body: Joi.object({
      status: Joi.string()
        .valid('SCHEDULED', 'CHECKED_IN', 'IN_SESSION', 'COMPLETED', 'CANCELLED', 'NO_SHOW')
        .required(),
    }),
  },

  setWaitTime: {
    params: Joi.object({
      id: commonSchemas.objectId.required(),
    }),
    body: Joi.object({
      waitTime: Joi.number().integer().min(0).required(),
    }),
  },
};

// User validation schemas
export const userSchemas = {
  register: {
    body: Joi.object({
      email: commonSchemas.email.required(),
      password: commonSchemas.password.required(),
      firstName: Joi.string().required().min(1).max(50),
      lastName: Joi.string().required().min(1).max(50),
      role: Joi.string().valid('admin', 'staff', 'provider').default('staff'),
    }),
  },

  login: {
    body: Joi.object({
      email: commonSchemas.email.required(),
      password: Joi.string().required(),
    }),
  },

  update: {
    params: Joi.object({
      id: commonSchemas.objectId.required(),
    }),
    body: Joi.object({
      email: commonSchemas.email,
      firstName: Joi.string().min(1).max(50),
      lastName: Joi.string().min(1).max(50),
      role: Joi.string().valid('admin', 'staff', 'provider'),
    }).min(1),
  },

  changePassword: {
    body: Joi.object({
      currentPassword: Joi.string().required(),
      newPassword: commonSchemas.password.required(),
    }),
  },
};

// Walk-in validation schemas
export const walkInSchemas = {
  create: {
    body: Joi.object({
      patientName: Joi.string().required().min(1).max(100),
      reason: Joi.string().required().min(1).max(500),
      priority: Joi.string().valid('STANDARD', 'URGENT').default('STANDARD'),
      contactInfo: Joi.string().max(100),
      notes: Joi.string().max(1000),
    }),
  },

  update: {
    params: Joi.object({
      id: commonSchemas.objectId.required(),
    }),
    body: Joi.object({
      status: Joi.string()
        .valid('WAITING', 'CALLED', 'IN_PROGRESS', 'COMPLETED', 'NO_SHOW')
        .required(),
    }),
  },

  list: {
    query: Joi.object({
      ...commonSchemas.pagination,
      status: Joi.string().valid(
        'WAITING',
        'CALLED',
        'IN_PROGRESS',
        'COMPLETED',
        'NO_SHOW',
      ),
      priority: Joi.string().valid('STANDARD', 'URGENT'),
      date: commonSchemas.date,
    }),
  },
};

// Wait time validation schemas
export const waitTimeSchemas = {
  update: {
    body: Joi.object({
      averageMinutes: Joi.number().integer().min(0).max(480).required(),
    }),
  },
};
