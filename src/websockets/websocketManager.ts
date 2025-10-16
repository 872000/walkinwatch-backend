
import { SERVICE_NAME } from '@walkinwatch/common/constants';
import type {
  EnvConfig,
  UserDTO,
} from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';
import { WebSocket } from 'ws';

import SocketServer from './socketServer';

import type AuthService from '@/services/authService';
import type { ClinicService } from '@/services/clinicService';

class WebSocketManager {
  private logger: Logger;
  private readonly serviceSocketServer: SocketServer;

  // Manage connections one a parent level respective to services
  private readonly connectionMap: Map<WebSocket, string | null> = new Map();

  public constructor(authService: AuthService, clinicService: ClinicService, envConfig: EnvConfig) {
    this.logger = new Logger(
      'output/webSocketManager.log',
      ['WebSocketManager'],
      process.env.NODE_ENV !== 'production' || false,
    );

    this.serviceSocketServer = new SocketServer({
      authService,
      clinicService,
      port: envConfig.port[SERVICE_NAME.GATEWAY_WS],
      path: envConfig.path[SERVICE_NAME.GATEWAY_WS],
      addSessionCallback: this.addSession.bind(this),
      removeSessionCallback: this.removeSession.bind(this),
      newConnectionCallback: this.handleNewConnection.bind(this),
    });
  }

  private handleNewConnection(ws: WebSocket): void {
    this.connectionMap.set(ws, null);
    void this.logger.log('New client connected and added to connection map as unauthenticated.', ['handleNewConnection']);

    ws.on('close', () => {
      this.removeSession(ws);
    });
  }

  private addSession(ws: WebSocket, userDTO: UserDTO): void {
    if (!this.connectionMap.has(ws)) {
      void this.logger.warn('Attempted to add session for a WebSocket that is not tracked.', ['addSession']);
      return;
    }

    const token = userDTO.token;

    if (!token) {
      void this.logger.warn('Attempted to add session with missing token.', ['addSession']);
      return;
    }

    this.connectionMap.set(ws, token);
    void this.logger.log(`Session added for token: ${token.slice(0, 5)}...`, ['addSession']);
  }

  private removeSession(ws: WebSocket): void {
    const token = this.connectionMap.get(ws);
    if (token) {
      this.connectionMap.delete(ws);
      void this.logger.log(`Session removed for token: ${token.slice(0, 5)}...`, ['removeSession']);
    } else {
      this.connectionMap.delete(ws);
      void this.logger.log('Unauthenticated WebSocket connection removed.', ['removeSession']);
    }

    if (ws.readyState !== WebSocket.CLOSED) {
      ws.close();
    }
  }

  public async notifyClinicAvailabilityChanged(clinicId: string): Promise<void> {
    try {
      await this.serviceSocketServer.broadcastClinicAvailability(clinicId);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to broadcast clinic availability change: ${message}`,
        ['notifyClinicAvailabilityChanged'],
        process.env.NODE_ENV !== 'production' || false,
      );
    }
  }

}

export default WebSocketManager;
