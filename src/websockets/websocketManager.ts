import { SERVICE_NAME } from '@walkinwatch/common/constants';
import type { EnvConfig, UserDTO, WebsocketMessage } from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';
import type WebSocket from 'ws';

import SocketServer from './socketServer';

import type AuthService from '@/services/authService';
import type { ClinicService } from '@/services/clinicService';

// What AppointmentService expects
export interface ClinicAvailabilityPublisher {
  notifyClinicAvailabilityChanged(clinicId: string): Promise<void>;
}

class WebSocketManager implements ClinicAvailabilityPublisher {
  private readonly logger: Logger;
  private readonly socketServer: SocketServer;

  private readonly sessions = new Map<WebSocket, UserDTO>();

  constructor(
    private readonly authService: AuthService,
    private readonly clinicService: ClinicService,
    private readonly envConfig: EnvConfig,
  ) {
    this.logger = new Logger(
      'output/websocketManager.log',
      ['WebSocketManager'],
      process.env.NODE_ENV !== 'production',
    );

    this.socketServer = new SocketServer({
      authService: this.authService,
      clinicService: this.clinicService,
      port: this.envConfig.port[SERVICE_NAME.GATEWAY_WS],
      path: '/ws',
      addSessionCallback: this.handleAddSession,
      removeSessionCallback: this.handleRemoveSession,
      newConnectionCallback: this.handleNewConnection,
      messageCallback: this.handleParsedMessage,
    });

    this.logger.system(
      `WebSocketManager initialized on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_WS]}`,
      [],
      process.env.NODE_ENV !== 'production',
    );
  }

  // ---------------------------------------------------------------------------
  // AppointmentService required method
  // ---------------------------------------------------------------------------
  public async notifyClinicAvailabilityChanged(clinicId: string): Promise<void> {
    await this.socketServer.broadcastClinicAvailability(clinicId);
  }

  // ---------------------------------------------------------------------------
  // RAW broadcast (no wrapping)
  // ---------------------------------------------------------------------------
  public broadcastRaw(text: string): void {
    this.socketServer.broadcastRaw(text);
  }

  // ---------------------------------------------------------------------------
  // Broadcast a REAL application event (NOT wrapped inside TOKEN_FLOW)
  // ---------------------------------------------------------------------------
  public broadcastToClinic(clinicId: string, event: any): void {
    const message = JSON.stringify(event);

    try {
      this.socketServer.broadcastRaw(message);
    } catch (err) {
      this.logger.error(
        `Failed to broadcast to clinic ${clinicId}: ${String(err)}`,
        ['ws', 'broadcast'],
      );
    }
  }

  // ---------------------------------------------------------------------------
  // PRE-BUILT HELPERS
  // ---------------------------------------------------------------------------
  public broadcastCallNext(clinicId: string, ticket: any) {
    this.broadcastToClinic(clinicId, {
      type: 'CALL_NEXT',
      data: ticket,
    });
  }

  public broadcastQueueSnapshot(clinicId: string, snapshot: any) {
    this.broadcastToClinic(clinicId, {
      type: 'QUEUE_SNAPSHOT',
      payload: snapshot,
    });
  }

  // ---------------------------------------------------------------------------
  // SocketServer callbacks
  // ---------------------------------------------------------------------------
  private handleAddSession = (socket: WebSocket, user: UserDTO): void => {
    this.sessions.set(socket, user);
    this.logger.info(`Session added for user ${user.id}`, ['websocket', 'session']);
  };

  private handleRemoveSession = (socket: WebSocket): void => {
    if (this.sessions.has(socket)) {
      this.sessions.delete(socket);
      this.logger.info('Session removed', ['websocket', 'session']);
    }
  };

  private handleNewConnection = (_socket: WebSocket): void => {
    this.logger.info('New WebSocket connection', ['websocket', 'connection']);
  };

  // ---------------------------------------------------------------------------
  // Handle incoming WS messages
  // ---------------------------------------------------------------------------
  private handleParsedMessage = (
    socket: WebSocket,
    message: WebsocketMessage,
  ): void => {
    this.logger.debug(
      `Incoming WS message: ${JSON.stringify(message)}`,
      ['websocket', 'incoming'],
    );
  };
}

export default WebSocketManager;
