import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import slowDown from 'express-slow-down';
import mongoSanitize from 'express-mongo-sanitize';
import compression from 'compression';
import { Request, Response, NextFunction, RequestHandler } from 'express';
import { createHash } from 'crypto';

/**
 * Security headers middleware using helmet
 */
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'ws:', 'wss:'],
      fontSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  dnsPrefetchControl: true,
  frameguard: { action: 'deny' },
  hidePoweredBy: true,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  ieNoOpen: true,
  noSniff: true,
  originAgentCluster: true,
  permittedCrossDomainPolicies: false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  xssFilter: true,
});

/**
 * MongoDB injection prevention
 */
export const sanitizeMongo = mongoSanitize({
  replaceWith: '_',
  onSanitize: ({ req, key }) => {
    console.warn(`Attempted MongoDB injection in ${key} from ${req.ip}`);
  },
});

/**
 * Response compression
 */
export const compressionMiddleware = compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  level: 6, // Balance between speed and compression
  threshold: 1024, // Only compress responses > 1KB
});

/**
 * General rate limiter - applies to all routes
 */
export const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this IP, please try again later.',
        retryAfter: (req as any).rateLimit?.resetTime,
      },
    });
  },
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/health' || req.path === '/metrics';
  },
  keyGenerator: (req) => {
    // Use IP + User ID (if authenticated) as key
    const userId = (req as any).user?.id || 'anonymous';
    const normalizedIp = req.ip ? ipKeyGenerator(req.ip) : 'unknown';
    return `${normalizedIp}-${userId}`;
  },
});

/**
 * Strict rate limiter for authentication endpoints
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Don't count successful requests
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: 'AUTH_RATE_LIMIT_EXCEEDED',
        message: 'Too many authentication attempts, please try again later.',
        retryAfter: (req as any).rateLimit?.resetTime,
      },
    });
  },
});

/**
 * API endpoint rate limiter
 */
export const apiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 30, // Limit each IP to 30 API requests per minute
  message: 'API rate limit exceeded.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Use API key if present, otherwise IP
    const apiKey = req.headers['x-api-key'] as string;
    if (apiKey) {
      return apiKey;
    }
    return req.ip ? ipKeyGenerator(req.ip) : 'unknown';
  },
});

/**
 * Speed limiter - gradually slows down responses after threshold
 */
export const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // Allow 50 requests per windowMs without delay
  delayMs: (hits) => hits * 100, // Add 100ms delay per request after delayAfter
  maxDelayMs: 2000, // Maximum delay of 2 seconds
  skip: (req) => {
    // Skip for health checks
    return req.path === '/health' || req.path === '/metrics';
  },
});

/**
 * Create rate limiter - for resource creation endpoints
 */
export const createRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // Limit each IP to 20 create requests per hour
  message: 'Too many resources created, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * File upload rate limiter
 */
export const uploadRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // Limit each IP to 10 uploads per hour
  message: 'Too many file uploads, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Prevent timing attacks on authentication
 */
export const timingSafeAuth = () => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    const minDelay = 500; // Minimum 500ms delay

    // Store original json method
    const originalJson = res.json.bind(res);

    // Override json method to add timing delay
    res.json = function(body: any) {
      const elapsed = Date.now() - startTime;
      const delay = Math.max(0, minDelay - elapsed);

      setTimeout(() => {
        originalJson(body);
      }, delay);

      return res;
    };

    next();
  };
};

/**
 * Request ID middleware for tracking
 */
export const requestId = () => {
  return (req: Request, res: Response, next: NextFunction) => {
    const id = req.headers['x-request-id'] as string ||
               `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    req.headers['x-request-id'] = id;
    res.setHeader('x-request-id', id);

    next();
  };
};

/**
 * CORS configuration factory
 */
export const corsOptions = (allowedOrigins: string[]) => ({
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin) ||
        allowedOrigins.includes('*') ||
        process.env.NODE_ENV === 'development') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'x-request-id'],
  exposedHeaders: ['x-request-id', 'x-ratelimit-limit', 'x-ratelimit-remaining', 'x-ratelimit-reset'],
  maxAge: 86400, // 24 hours
});

/**
 * IP whitelist middleware
 */
export const ipWhitelist = (whitelist: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIp = req.ip || req.socket.remoteAddress || '';

    if (whitelist.length === 0 || whitelist.includes(clientIp)) {
      next();
    } else {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN_IP',
          message: 'Access denied from this IP address',
        },
      });
    }
  };
};

/**
 * API key authentication middleware
 */
export const apiKeyAuth = (validKeys: Set<string>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const apiKey = req.headers['x-api-key'] as string;

    if (!apiKey) {
      return res.status(401).json({
        error: {
          code: 'MISSING_API_KEY',
          message: 'API key is required',
        },
      });
    }

    // Hash the API key for comparison (timing-safe)
    const hashedKey = createHash('sha256').update(apiKey).digest('hex');
    const isValid = Array.from(validKeys).some(validKey => {
      const hashedValidKey = createHash('sha256').update(validKey).digest('hex');
      return hashedKey === hashedValidKey;
    });

    if (!isValid) {
      return res.status(401).json({
        error: {
          code: 'INVALID_API_KEY',
          message: 'Invalid API key',
        },
      });
    }

    next();
  };
};

/**
 * Security middleware bundle - apply all security measures
 */
export const securityBundle = (options?: {
  allowedOrigins?: string[];
  ipWhitelist?: string[];
  apiKeys?: Set<string>;
}): RequestHandler[] => {
  const middlewares: RequestHandler[] = [
    requestId(),
    securityHeaders,
    sanitizeMongo,
    compressionMiddleware,
    generalRateLimiter,
    speedLimiter,
  ];

  if (options?.ipWhitelist && options.ipWhitelist.length > 0) {
    middlewares.push(ipWhitelist(options.ipWhitelist));
  }

  return middlewares;
};
