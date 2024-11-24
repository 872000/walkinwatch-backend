import { WebSocket } from 'ws';

import AuthService from '@/services/authService';
import { SERVICE_NAME } from '@walkinwatch/common/constants';
import {
  EnvConfig,
  UserDTO,
} from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';

import SocketServer from './socketServer';

class WebSocketManager {
  private logger: Logger;
  private readonly serviceSocketServer: SocketServer;

  // Manage connections one a parent level respective to services
  private readonly connectionMap: Map<WebSocket, string | null> = new Map();

  public constructor(authService: AuthService, envConfig: EnvConfig) {
    this.logger = new Logger(
      'output/webSocketManager.log',
      ['WebSocketManager'],
      process.env.NODE_ENV !== 'production' || false
    );

    this.serviceSocketServer = new SocketServer(
      authService,
      envConfig.port[SERVICE_NAME.GATEWAY_WS],
      envConfig.path[SERVICE_NAME.GATEWAY_WS],
      this.addSession.bind(this),
      this.removeSession.bind(this),
      this.handleNewConnection.bind(this),
    );
  }

  private handleNewConnection(ws: WebSocket): void {
    this.connectionMap.set(ws, null);
    this.logger.log('New client connected and added to connection map as unauthenticated.', ['handleNewConnection']);

    ws.on('close', () => {
      this.removeSession(ws);
    });
  }

  private addSession(ws: WebSocket, userDTO: UserDTO): void {
    if (!this.connectionMap.has(ws)) {
      this.logger.warn('Attempted to add session for a WebSocket that is not tracked.', ['addSession']);
      return;
    }

    const token = userDTO.token;

    if (!token) {
      this.logger.warn('Attempted to add session with missing token.', ['addSession']);
      return;
    }

    this.connectionMap.set(ws, token);
    this.logger.log(`Session added for token: ${token.slice(0, 5)}...`, ['addSession']);
  }

  private removeSession(ws: WebSocket): void {
    const token = this.connectionMap.get(ws);
    if (token) {
      this.connectionMap.delete(ws);
      this.logger.log(`Session removed for token: ${token.slice(0, 5)}...`, ['removeSession']);
    } else {
      this.connectionMap.delete(ws);
      this.logger.log('Unauthenticated WebSocket connection removed.', ['removeSession']);
    }

    if (ws.readyState !== WebSocket.CLOSED) {
      ws.close();
    }
  }

}

export default WebSocketManager;
