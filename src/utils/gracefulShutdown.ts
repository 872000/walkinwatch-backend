import type { Server } from 'http';

import type { MongoClient } from 'mongodb';
import type { Server as WebSocketServer } from 'ws';

import { logger } from './logger';

interface ShutdownOptions {
  timeout?: number; // Timeout in milliseconds
  forceExit?: boolean; // Force process exit after timeout
  signals?: string[]; // Signals to listen for
}

interface ShutdownCallback {
  name: string;
  handler: () => Promise<void>;
  priority: number; // Lower number = higher priority
}

class GracefulShutdown {
  private httpServer?: Server;
  private wsServer?: WebSocketServer;
  private mongoClient?: MongoClient;
  private callbacks: ShutdownCallback[] = [];
  private isShuttingDown: boolean = false;
  private shutdownTimeout: number = 30000; // 30 seconds default
  private forceExit: boolean = true;
  private signals: string[] = ['SIGTERM', 'SIGINT', 'SIGQUIT'];
  private connections: Set<any> = new Set();

  constructor(options?: ShutdownOptions) {
    if (options?.timeout) {
      this.shutdownTimeout = options.timeout;
    }
    if (options?.forceExit !== undefined) {
      this.forceExit = options.forceExit;
    }
    if (options?.signals) {
      this.signals = options.signals;
    }

    this.setupSignalHandlers();
  }

  /**
   * Setup signal handlers
   */
  private setupSignalHandlers(): void {
    this.signals.forEach(signal => {
      process.on(signal, async () => {
        logger.info(`Received ${signal} signal, starting graceful shutdown...`);
        await this.shutdown();
      });
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', async (error) => {
      logger.error('Uncaught exception:', { error: error.message, stack: error.stack });
      await this.shutdown(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', async (reason, promise) => {
      logger.error('Unhandled promise rejection:', { reason, promise });
      await this.shutdown(1);
    });
  }

  /**
   * Register HTTP server for graceful shutdown
   */
  public registerHttpServer(server: Server): void {
    this.httpServer = server;

    // Track connections
    server.on('connection', (connection) => {
      this.connections.add(connection);

      connection.on('close', () => {
        this.connections.delete(connection);
      });
    });

    logger.info('HTTP server registered for graceful shutdown');
  }

  /**
   * Register WebSocket server for graceful shutdown
   */
  public registerWsServer(wsServer: WebSocketServer): void {
    this.wsServer = wsServer;
    logger.info('WebSocket server registered for graceful shutdown');
  }

  /**
   * Register MongoDB client for graceful shutdown
   */
  public registerMongoClient(client: MongoClient): void {
    this.mongoClient = client;
    logger.info('MongoDB client registered for graceful shutdown');
  }

  /**
   * Register custom shutdown callback
   */
  public registerCallback(name: string, handler: () => Promise<void>, priority: number = 100): void {
    this.callbacks.push({ name, handler, priority });
    this.callbacks.sort((a, b) => a.priority - b.priority);
    logger.info(`Registered shutdown callback: ${name} with priority ${priority}`);
  }

  /**
   * Perform graceful shutdown
   */
  public async shutdown(exitCode: number = 0): Promise<void> {
    if (this.isShuttingDown) {
      logger.warn('Shutdown already in progress');
      return;
    }

    this.isShuttingDown = true;
    logger.info('Starting graceful shutdown process...');

    // Set timeout for forced shutdown
    const timeoutId = setTimeout(() => {
      logger.error(`Graceful shutdown timeout (${this.shutdownTimeout}ms) exceeded, forcing exit...`);
      if (this.forceExit) {
        process.exit(exitCode);
      }
    }, this.shutdownTimeout);

    try {
      // Step 1: Stop accepting new requests
      await this.stopAcceptingRequests();

      // Step 2: Close WebSocket connections
      await this.closeWebSocketConnections();

      // Step 3: Wait for ongoing requests to complete
      await this.waitForRequests();

      // Step 4: Execute custom callbacks
      await this.executeCallbacks();

      // Step 5: Close database connections
      await this.closeDatabaseConnections();

      // Step 6: Close remaining connections
      await this.closeConnections();

      // Clear timeout
      clearTimeout(timeoutId);

      logger.info('Graceful shutdown completed successfully');

      // Exit process
      process.exit(exitCode);
    } catch (error) {
      logger.error('Error during graceful shutdown:', error);
      clearTimeout(timeoutId);

      if (this.forceExit) {
        process.exit(1);
      }
    }
  }

  /**
   * Stop accepting new requests
   */
  private async stopAcceptingRequests(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.httpServer) {
        resolve();
        return;
      }

      logger.info('Stopping HTTP server from accepting new requests...');

      this.httpServer.close((error) => {
        if (error) {
          logger.error('Error closing HTTP server:', error);
        } else {
          logger.info('HTTP server stopped accepting new requests');
        }
        resolve();
      });
    });
  }

  /**
   * Close WebSocket connections
   */
  private async closeWebSocketConnections(): Promise<void> {
    if (!this.wsServer) {
      return;
    }

    logger.info('Closing WebSocket connections...');

    return new Promise((resolve) => {
      let closed = 0;
      const clients = this.wsServer!.clients.size;

      if (clients === 0) {
        logger.info('No WebSocket connections to close');
        resolve();
        return;
      }

      // Send close message to all clients
      this.wsServer!.clients.forEach((client) => {
        client.close(1001, 'Server shutting down');
        closed++;

        if (closed === clients) {
          logger.info(`Closed ${clients} WebSocket connections`);
          resolve();
        }
      });

      // Timeout for WebSocket closure
      setTimeout(() => {
        logger.warn('WebSocket closure timeout, continuing shutdown...');
        resolve();
      }, 5000);
    });
  }

  /**
   * Wait for ongoing requests to complete
   */
  private async waitForRequests(): Promise<void> {
    const maxWaitTime = 20000; // 20 seconds max wait for requests
    const checkInterval = 100; // Check every 100ms
    let waited = 0;

    logger.info('Waiting for ongoing requests to complete...');

    return new Promise((resolve) => {
      const checkConnections = () => {
        if (this.connections.size === 0 || waited >= maxWaitTime) {
          if (this.connections.size > 0) {
            logger.warn(`Forcefully closing ${this.connections.size} remaining connections`);
          } else {
            logger.info('All requests completed');
          }
          resolve();
          return;
        }

        waited += checkInterval;
        setTimeout(checkConnections, checkInterval);
      };

      checkConnections();
    });
  }

  /**
   * Execute registered callbacks
   */
  private async executeCallbacks(): Promise<void> {
    for (const callback of this.callbacks) {
      try {
        logger.info(`Executing shutdown callback: ${callback.name}`);
        await callback.handler();
        logger.info(`Completed shutdown callback: ${callback.name}`);
      } catch (error) {
        logger.error(`Error in shutdown callback ${callback.name}:`, error);
      }
    }
  }

  /**
   * Close database connections
   */
  private async closeDatabaseConnections(): Promise<void> {
    if (!this.mongoClient) {
      return;
    }

    logger.info('Closing MongoDB connections...');

    try {
      await this.mongoClient.close();
      logger.info('MongoDB connections closed');
    } catch (error) {
      logger.error('Error closing MongoDB connections:', error);
    }
  }

  /**
   * Force close remaining connections
   */
  private async closeConnections(): Promise<void> {
    if (this.connections.size === 0) {
      return;
    }

    logger.warn(`Forcefully closing ${this.connections.size} remaining connections`);

    this.connections.forEach((connection) => {
      try {
        connection.destroy();
      } catch (error) {
        logger.error('Error destroying connection:', error);
      }
    });

    this.connections.clear();
  }

  /**
   * Check if shutdown is in progress
   */
  public isShutdownInProgress(): boolean {
    return this.isShuttingDown;
  }

  /**
   * Create middleware to reject requests during shutdown
   */
  public middleware() {
    return (req: any, res: any, next: any) => {
      if (this.isShuttingDown) {
        res.status(503).json({
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Server is shutting down',
          },
        });
        return;
      }
      next();
    };
  }
}

// Create singleton instance
const gracefulShutdown = new GracefulShutdown();

// Export instance and class
export { gracefulShutdown, GracefulShutdown };

// Helper function to setup graceful shutdown
export const setupGracefulShutdown = (
  httpServer?: Server,
  wsServer?: WebSocketServer,
  mongoClient?: MongoClient,
  options?: ShutdownOptions,
): GracefulShutdown => {
  const instance = new GracefulShutdown(options);

  if (httpServer) {
    instance.registerHttpServer(httpServer);
  }

  if (wsServer) {
    instance.registerWsServer(wsServer);
  }

  if (mongoClient) {
    instance.registerMongoClient(mongoClient);
  }

  return instance;
};

export default gracefulShutdown;