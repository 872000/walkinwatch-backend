import path from 'path';

import type { NextFunction, Request } from 'express';
import winston, { format } from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  verbose: 4,
  debug: 5,
  silly: 6,
};

// Define colors for each level
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  verbose: 'cyan',
  debug: 'blue',
  silly: 'grey',
};

// Add colors to winston
winston.addColors(colors);

// Define log format
const logFormat = format.combine(
  format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  format.errors({ stack: true }),
  format.splat(),
  format.json(),
);

// Console format for development
const consoleFormat = format.combine(
  format.colorize({ all: true }),
  format.timestamp({ format: 'HH:mm:ss.SSS' }),
  format.align(),
  format.printf((info) => {
    const { timestamp, level, message, ...meta } = info;
    let msg = `${timestamp} [${level}]: ${message}`;

    if (Object.keys(meta).length > 0) {
      msg += ` ${JSON.stringify(meta, null, 2)}`;
    }

    return msg;
  }),
);

/**
 * Create Winston logger instance
 */
class Logger {
  private logger: winston.Logger;
  private static instance: Logger;

  constructor() {
    const isDevelopment = process.env.NODE_ENV === 'development';
    const isTest = process.env.NODE_ENV === 'test';

    // Define transports
    const transports: winston.transport[] = [];

    // Console transport
    if (!isTest) {
      transports.push(
        new winston.transports.Console({
          level: isDevelopment ? 'debug' : 'info',
          format: isDevelopment ? consoleFormat : logFormat,
        }),
      );
    }

    // File transports (rotating daily)
    if (!isTest) {
      // Error log file
      transports.push(
        new DailyRotateFile({
          filename: path.join('logs', 'error-%DATE%.log'),
          datePattern: 'YYYY-MM-DD',
          level: 'error',
          maxSize: '10m',
          maxFiles: '30d',
          format: logFormat,
          zippedArchive: true,
        }),
      );

      // Combined log file
      transports.push(
        new DailyRotateFile({
          filename: path.join('logs', 'combined-%DATE%.log'),
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '14d',
          format: logFormat,
          zippedArchive: true,
        }),
      );

      // HTTP request log file
      transports.push(
        new DailyRotateFile({
          filename: path.join('logs', 'http-%DATE%.log'),
          datePattern: 'YYYY-MM-DD',
          level: 'http',
          maxSize: '20m',
          maxFiles: '7d',
          format: logFormat,
          zippedArchive: true,
        }),
      );
    }

    // Create logger
    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
      levels,
      format: logFormat,
      transports,
      exitOnError: false,
    });
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  /**
   * Log error
   */
  public error(message: string, meta?: any): void {
    this.logger.error(message, meta);
  }

  /**
   * Log warning
   */
  public warn(message: string, meta?: any): void {
    this.logger.warn(message, meta);
  }

  /**
   * Log info
   */
  public info(message: string, meta?: any): void {
    this.logger.info(message, meta);
  }

  /**
   * Log HTTP request
   */
  public http(message: string, meta?: any): void {
    this.logger.http(message, meta);
  }

  /**
   * Log verbose
   */
  public verbose(message: string, meta?: any): void {
    this.logger.verbose(message, meta);
  }

  /**
   * Log debug
   */
  public debug(message: string, meta?: any): void {
    this.logger.debug(message, meta);
  }

  /**
   * Log silly
   */
  public silly(message: string, meta?: any): void {
    this.logger.silly(message, meta);
  }

  /**
   * Create child logger with context
   */
  public child(meta: any): winston.Logger {
    return this.logger.child(meta);
  }

  /**
   * Log HTTP request details
   */
  public logRequest(req: Request, res: any, responseTime: number): void {
    const meta = {
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode: res.statusCode,
      responseTime: `${responseTime}ms`,
      ip: req.ip || req.socket.remoteAddress,
      userAgent: req.get('user-agent'),
      requestId: req.headers['x-request-id'],
      userId: (req as any).user?.id,
    };

    const message = `${req.method} ${req.originalUrl || req.url} ${res.statusCode} ${responseTime}ms`;

    if (res.statusCode >= 500) {
      this.error(message, meta);
    } else if (res.statusCode >= 400) {
      this.warn(message, meta);
    } else {
      this.http(message, meta);
    }
  }

  /**
   * Log database query
   */
  public logQuery(operation: string, collection: string, duration: number, meta?: any): void {
    this.debug(`Database ${operation} on ${collection}`, {
      operation,
      collection,
      duration: `${duration}ms`,
      ...meta,
    });
  }

  /**
   * Log external API call
   */
  public logApiCall(method: string, url: string, statusCode: number, duration: number, meta?: any): void {
    const message = `External API: ${method} ${url} ${statusCode} ${duration}ms`;

    if (statusCode >= 500) {
      this.error(message, meta);
    } else if (statusCode >= 400) {
      this.warn(message, meta);
    } else {
      this.info(message, meta);
    }
  }

  /**
   * Log business event
   */
  public logEvent(eventName: string, meta?: any): void {
    this.info(`Event: ${eventName}`, {
      event: eventName,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  }

  /**
   * Log performance metric
   */
  public logMetric(metricName: string, value: number, unit: string, meta?: any): void {
    this.verbose(`Metric: ${metricName}`, {
      metric: metricName,
      value,
      unit,
      ...meta,
    });
  }

  /**
   * Create request logger middleware
   */
  public requestLogger() {
    return (req: Request, res: any, next: NextFunction) => {
      const startTime = Date.now();

      // Log request
      this.debug(`Incoming request: ${req.method} ${req.originalUrl || req.url}`, {
        method: req.method,
        url: req.originalUrl || req.url,
        headers: this.sanitizeHeaders(req.headers),
        query: req.query,
        body: this.sanitizeBody(req.body),
        ip: req.ip || req.socket.remoteAddress,
      });

      // Capture response
      const originalSend = res.send;
      res.send = function(data: any) {
        res.send = originalSend;
        const responseTime = Date.now() - startTime;

        // Log response
        Logger.getInstance().logRequest(req, res, responseTime);

        return res.send(data);
      };

      next();
    };
  }

  /**
   * Sanitize headers for logging
   */
  private sanitizeHeaders(headers: any): any {
    const sanitized = { ...headers };
    const sensitiveHeaders = ['authorization', 'cookie', 'x-api-key'];

    for (const header of sensitiveHeaders) {
      if (header in sanitized) {
        sanitized[header] = '***REDACTED***';
      }
    }

    return sanitized;
  }

  /**
   * Sanitize body for logging
   */
  private sanitizeBody(body: any): any {
    if (!body) return body;

    const sanitized = { ...body };
    const sensitiveFields = ['password', 'token', 'secret', 'key', 'creditCard', 'ssn'];

    for (const field of sensitiveFields) {
      if (field in sanitized) {
        sanitized[field] = '***REDACTED***';
      }
    }

    return sanitized;
  }

  /**
   * Stream for Morgan HTTP logger
   */
  public get stream() {
    return {
      write: (message: string) => {
        this.http(message.trim());
      },
    };
  }
}

// Export singleton instance
export const logger = Logger.getInstance();

// Export logger class for testing
export { Logger };

// Helper functions for structured logging
export const logError = (error: Error, context?: any) => {
  logger.error(error.message, {
    name: error.name,
    stack: error.stack,
    ...context,
  });
};

export const logInfo = (message: string, context?: any) => {
  logger.info(message, context);
};

export const logWarn = (message: string, context?: any) => {
  logger.warn(message, context);
};

export const logDebug = (message: string, context?: any) => {
  logger.debug(message, context);
};

export const logHttp = (message: string, context?: any) => {
  logger.http(message, context);
};

// Audit logging for sensitive operations
export const auditLog = (action: string, userId: string, details?: any) => {
  logger.info(`Audit: ${action}`, {
    audit: true,
    action,
    userId,
    timestamp: new Date().toISOString(),
    ...details,
  });
};

// Performance logging
export const perfLog = {
  start: (operation: string): { operation: string; startTime: number } => ({
    operation,
    startTime: Date.now(),
  }),
  end: (context: { operation: string; startTime: number }, meta?: any) => {
    const duration = Date.now() - context.startTime;
    logger.verbose(`Performance: ${context.operation}`, {
      operation: context.operation,
      duration: `${duration}ms`,
      ...meta,
    });
    return duration;
  },
};

export default logger;
