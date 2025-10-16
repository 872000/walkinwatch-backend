import os from 'os';

import type { Request, Response } from 'express';
import { Router } from 'express';
import type { Db } from 'mongodb';


import { logger } from '../utils/logger';

interface HealthCheck {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  service: string;
  version: string;
  environment: string;
  checks: {
    [key: string]: {
      status: 'pass' | 'fail' | 'warn';
      message?: string;
      responseTime?: number;
      details?: any;
    };
  };
}

interface SystemMetrics {
  cpu: {
    usage: number;
    cores: number;
  };
  memory: {
    total: number;
    used: number;
    free: number;
    percentage: number;
  };
  process: {
    pid: number;
    memory: NodeJS.MemoryUsage;
    uptime: number;
  };
}

export class HealthRoutes {
  private router: Router;
  private db: Db;
  private startTime: Date;
  private isShuttingDown: boolean = false;

  constructor(db: Db) {
    this.router = Router();
    this.db = db;
    this.startTime = new Date();
    this.setupRoutes();
  }

  private setupRoutes(): void {
    // Basic health check - for load balancers
    this.router.get('/health', this.basicHealth.bind(this));

    // Liveness probe - is the service alive?
    this.router.get('/health/live', this.liveness.bind(this));

    // Readiness probe - is the service ready to accept traffic?
    this.router.get('/health/ready', this.readiness.bind(this));

    // Detailed health check - for monitoring
    this.router.get('/health/detailed', this.detailedHealth.bind(this));

    // System metrics
    this.router.get('/metrics', this.metrics.bind(this));

    // Version info
    this.router.get('/version', this.version.bind(this));
  }

  /**
   * Basic health check endpoint
   */
  private async basicHealth(req: Request, res: Response): Promise<void> {
    if (this.isShuttingDown) {
      res.status(503).send('Service is shutting down');
      return;
    }

    res.status(200).send('OK');
  }

  /**
   * Liveness probe - checks if the application is running
   */
  private async liveness(req: Request, res: Response): Promise<void> {
    const health: HealthCheck = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      service: 'walkinwatch-backend',
      version: process.env.npm_package_version || '0.0.0',
      environment: process.env.NODE_ENV || 'development',
      checks: {
        process: {
          status: 'pass',
        },
      },
    };

    res.status(200).json(health);
  }

  /**
   * Readiness probe - checks if the application is ready to serve traffic
   */
  private async readiness(req: Request, res: Response): Promise<void> {
    if (this.isShuttingDown) {
      res.status(503).json({
        status: 'unhealthy',
        message: 'Service is shutting down',
      });
      return;
    }

    const checks = await this.performReadinessChecks();
    const overallStatus = this.determineOverallStatus(checks);

    const health: HealthCheck = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      service: 'walkinwatch-backend',
      version: process.env.npm_package_version || '0.0.0',
      environment: process.env.NODE_ENV || 'development',
      checks,
    };

    const statusCode = overallStatus === 'healthy' ? 200 : 503;
    res.status(statusCode).json(health);
  }

  /**
   * Detailed health check with all dependencies
   */
  private async detailedHealth(req: Request, res: Response): Promise<void> {
    const checks = await this.performDetailedChecks();
    const overallStatus = this.determineOverallStatus(checks);

    const health: HealthCheck = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      service: 'walkinwatch-backend',
      version: process.env.npm_package_version || '0.0.0',
      environment: process.env.NODE_ENV || 'development',
      checks,
    };

    const statusCode = overallStatus === 'healthy' ? 200 :
      overallStatus === 'degraded' ? 200 : 503;

    res.status(statusCode).json(health);
  }

  /**
   * System metrics endpoint
   */
  private async metrics(req: Request, res: Response): Promise<void> {
    const metrics = this.getSystemMetrics();

    // Format as Prometheus metrics if requested
    const format = req.query.format as string;
    if (format === 'prometheus') {
      const prometheusMetrics = this.formatPrometheusMetrics(metrics);
      res.set('Content-Type', 'text/plain; version=0.0.4');
      res.send(prometheusMetrics);
    } else {
      res.json(metrics);
    }
  }

  /**
   * Version information endpoint
   */
  private version(req: Request, res: Response): void {
    res.json({
      service: 'walkinwatch-backend',
      version: process.env.npm_package_version || '0.0.0',
      environment: process.env.NODE_ENV || 'development',
      node: process.version,
      uptime: process.uptime(),
      startTime: this.startTime.toISOString(),
      buildTime: process.env.BUILD_TIME || 'unknown',
      commitHash: process.env.COMMIT_HASH || 'unknown',
    });
  }

  /**
   * Perform readiness checks
   */
  private async performReadinessChecks(): Promise<HealthCheck['checks']> {
    const checks: HealthCheck['checks'] = {};

    // Check MongoDB connection
    checks.mongodb = await this.checkMongoDB();

    // Check if service is shutting down
    checks.shutdown = {
      status: this.isShuttingDown ? 'fail' : 'pass',
      message: this.isShuttingDown ? 'Service is shutting down' : 'Service is running',
    };

    return checks;
  }

  /**
   * Perform detailed health checks
   */
  private async performDetailedChecks(): Promise<HealthCheck['checks']> {
    const checks: HealthCheck['checks'] = {};

    // MongoDB check
    checks.mongodb = await this.checkMongoDB();

    // Redis check (if configured)
    if (process.env.REDIS_HOST) {
      checks.redis = await this.checkRedis();
    }

    // Memory check
    checks.memory = this.checkMemory();

    // Disk space check
    checks.disk = await this.checkDiskSpace();

    // External services (if any)
    checks.externalServices = await this.checkExternalServices();

    return checks;
  }

  /**
   * Check MongoDB connection
   */
  private async checkMongoDB(): Promise<HealthCheck['checks']['mongodb']> {
    const startTime = Date.now();

    try {
      await this.db.admin().ping();
      const responseTime = Date.now() - startTime;

      return {
        status: responseTime < 100 ? 'pass' : 'warn',
        responseTime,
        message: 'MongoDB is connected',
      };
    } catch (error) {
      logger.error('MongoDB health check failed', { error });
      return {
        status: 'fail',
        message: 'MongoDB connection failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Check Redis connection (placeholder)
   */
  private async checkRedis(): Promise<HealthCheck['checks']['redis']> {
    // TODO: Implement Redis health check when Redis is added
    return {
      status: 'pass',
      message: 'Redis check not implemented',
    };
  }

  /**
   * Check memory usage
   */
  private checkMemory(): HealthCheck['checks']['memory'] {
    const memUsage = process.memoryUsage();
    const heapUsedPercentage = (memUsage.heapUsed / memUsage.heapTotal) * 100;

    if (heapUsedPercentage > 90) {
      return {
        status: 'fail',
        message: `Memory usage critical: ${heapUsedPercentage.toFixed(2)}%`,
        details: memUsage,
      };
    } else if (heapUsedPercentage > 75) {
      return {
        status: 'warn',
        message: `Memory usage high: ${heapUsedPercentage.toFixed(2)}%`,
        details: memUsage,
      };
    }

    return {
      status: 'pass',
      message: `Memory usage normal: ${heapUsedPercentage.toFixed(2)}%`,
      details: memUsage,
    };
  }

  /**
   * Check disk space (simplified)
   */
  private async checkDiskSpace(): Promise<HealthCheck['checks']['disk']> {
    // This is a simplified check - in production, use a library like 'check-disk-space'
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedPercentage = ((totalMemory - freeMemory) / totalMemory) * 100;

    if (usedPercentage > 90) {
      return {
        status: 'fail',
        message: `System memory critical: ${usedPercentage.toFixed(2)}%`,
      };
    } else if (usedPercentage > 80) {
      return {
        status: 'warn',
        message: `System memory high: ${usedPercentage.toFixed(2)}%`,
      };
    }

    return {
      status: 'pass',
      message: `System memory normal: ${usedPercentage.toFixed(2)}%`,
    };
  }

  /**
   * Check external services
   */
  private async checkExternalServices(): Promise<HealthCheck['checks']['external']> {
    // Check if any external services are configured and reachable
    // This is a placeholder for actual external service checks

    return {
      status: 'pass',
      message: 'No external services configured',
    };
  }

  /**
   * Determine overall health status
   */
  private determineOverallStatus(checks: HealthCheck['checks']): HealthCheck['status'] {
    let hasFailure = false;
    let hasWarning = false;

    for (const check of Object.values(checks)) {
      if (check.status === 'fail') {
        hasFailure = true;
        break;
      } else if (check.status === 'warn') {
        hasWarning = true;
      }
    }

    if (hasFailure) {
      return 'unhealthy';
    } else if (hasWarning) {
      return 'degraded';
    }

    return 'healthy';
  }

  /**
   * Get system metrics
   */
  private getSystemMetrics(): SystemMetrics {
    const cpus = os.cpus();
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;

    return {
      cpu: {
        usage: os.loadavg()[0], // 1-minute load average
        cores: cpus.length,
      },
      memory: {
        total: totalMemory,
        used: usedMemory,
        free: freeMemory,
        percentage: (usedMemory / totalMemory) * 100,
      },
      process: {
        pid: process.pid,
        memory: process.memoryUsage(),
        uptime: process.uptime(),
      },
    };
  }

  /**
   * Format metrics for Prometheus
   */
  private formatPrometheusMetrics(metrics: SystemMetrics): string {
    const lines: string[] = [];

    // CPU metrics
    lines.push('# HELP cpu_usage_ratio The CPU usage ratio');
    lines.push('# TYPE cpu_usage_ratio gauge');
    lines.push(`cpu_usage_ratio ${metrics.cpu.usage}`);

    // Memory metrics
    lines.push('# HELP memory_usage_bytes Memory usage in bytes');
    lines.push('# TYPE memory_usage_bytes gauge');
    lines.push(`memory_usage_bytes{type="total"} ${metrics.memory.total}`);
    lines.push(`memory_usage_bytes{type="used"} ${metrics.memory.used}`);
    lines.push(`memory_usage_bytes{type="free"} ${metrics.memory.free}`);

    // Process metrics
    lines.push('# HELP process_memory_bytes Process memory usage in bytes');
    lines.push('# TYPE process_memory_bytes gauge');
    lines.push(`process_memory_bytes{type="rss"} ${metrics.process.memory.rss}`);
    lines.push(`process_memory_bytes{type="heapTotal"} ${metrics.process.memory.heapTotal}`);
    lines.push(`process_memory_bytes{type="heapUsed"} ${metrics.process.memory.heapUsed}`);
    lines.push(`process_memory_bytes{type="external"} ${metrics.process.memory.external}`);

    lines.push('# HELP process_uptime_seconds Process uptime in seconds');
    lines.push('# TYPE process_uptime_seconds counter');
    lines.push(`process_uptime_seconds ${metrics.process.uptime}`);

    return lines.join('\n');
  }

  /**
   * Set shutdown state
   */
  public setShuttingDown(value: boolean): void {
    this.isShuttingDown = value;
  }

  /**
   * Get router
   */
  public getRouter(): Router {
    return this.router;
  }
}

export default HealthRoutes;