import WebSocket from 'ws';

import AuthService from '@/services/authService';
import { WEBSOCKET_EVENT } from '@walkinwatch/common/constants';
import {
  UserDTO,
  WebsocketMessage,
} from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';
import { WebSocketServer } from '@walkinwatch/common/websockets';

type AddSessionCallback = (ws: WebSocket, userDTO: UserDTO) => void;
type RemoveSessionCallback = (ws: WebSocket) => void;

type NewConnectionCallback = (ws: WebSocket) => void;

class SocketServer extends WebSocketServer {
  private authService: AuthService;

  private addSessionCallback: AddSessionCallback;
  private removeSessionCallback: RemoveSessionCallback;
  private newConnectionCallback: NewConnectionCallback;

  constructor(
    authService: AuthService,
    port: number,
    path: string,
    addSessionCallback: AddSessionCallback,
    removeSessionCallback: RemoveSessionCallback,
    newConnectionCallback: NewConnectionCallback,
  ) {
    super(port, path);
    this.authService = authService;
    this.addSessionCallback = addSessionCallback;
    this.removeSessionCallback = removeSessionCallback;
    this.newConnectionCallback = newConnectionCallback;

    this.logger = new Logger('output/socketServer.log', ['SocketServer'], process.env.NODE_ENV !== 'production' || false);
    this.logger.system(`Websocket server is running on port ${port}`, [], process.env.NODE_ENV !== 'production' || false);
  }

  protected onConnection(ws: WebSocket): void {
    super.onConnection(ws);
    this.logger.info(`Client connected: ${ws}`, [], process.env.NODE_ENV !== 'production' || false);
    
    try {
      this.newConnectionCallback(ws);
    } catch (error) {
      this.logger.error(`Error in newConnectionCallback: ${error}`, [], process.env.NODE_ENV !== 'production' || false);
      ws.close(1011, 'Internal Server Error');
    }
  }

  protected onClose(ws: WebSocket, code: number, reason: Buffer): void {
    super.onClose(ws, code, reason);
    this.logger.info(`Client disconnected: ${ws}, Code: ${code}, Reason: ${reason.toString()}`, [], process.env.NODE_ENV !== 'production' || false);
    
    try {
      this.removeSessionCallback(ws);
    } catch (error) {
      this.logger.error(`Error in removeSessionCallback during onClose: ${error}`, [], process.env.NODE_ENV !== 'production' || false);
    }
  }

  protected async onMessage(ws: WebSocket, message: string): Promise<void> {
    this.logger.log(`Received message from the client: ${message}`, ["websocket", "controller", "onMessage"]);

    let parsedData: WebsocketMessage;

    try {
      parsedData = JSON.parse(message);
    } catch (error) {
      this.logger.error(`Failed to parse message: ${error}`, ["websocket", "controller", "onMessage"]);
      this.sendError(ws, 'Invalid JSON format');
      return;
    }

    // TODO: Implement auth token
    // const { token } = parsedData;
    // if (!token) {
    //   this.logger.error('No token found in the message', ["websocket", "controller", "onMessage"]);
    //   this.sendError(ws, 'No token found');
    //   return;
    // }

    switch (parsedData.event) {
      // case WEBSOCKET_EVENT.AUTH:
      //   try {
      //     const userDTO = await this.handleAuthToken(ws, token);
      //     if (!userDTO) {
      //       this.sendToClient(ws, JSON.stringify({ event: WEBSOCKET_EVENT.AUTH, data: { result: { success: false, error: 'Invalid token' } } }));
      //       ws.close(4003, 'Authentication Failed');
      //       return;
      //     }
          
      //     this.addSessionCallback(ws, userDTO);
      //   } catch (error) {
      //     this.logger.error(`Error handling auth token: ${error}`, ["websocket", "controller", "onMessage"]);
      //     this.sendError(ws, 'Internal Server Error');
      //     ws.close(1011, 'Internal Server Error');
      //   }
      //   break;
      case WEBSOCKET_EVENT.CLINICS_GET:
      try {
        const { radius, longitude, latitude } = parsedData.data;
        
        // Mock data for now - this would typically come from a service
        const clinics = [
          {
            name: "Clinic A",
            waitTime: "15 min",
            distance: "0.5 mi",
            coordinate: {
              latitude: 43.4695,
              longitude: -79.6990
            }
          },
          {
            name: "Clinic B",
            waitTime: "10 min",
            distance: "1.2 mi",
            coordinate: {
              latitude: 43.4680,
              longitude: -79.6975
            }
          }
        ];

        const response = {
          event: WEBSOCKET_EVENT.CLINICS_UPDATE,
          data: {
            result: {
              success: true,
              clinics
            }
          }
        };

        this.sendToClient(ws, JSON.stringify(response));
      } catch (error) {
        this.logger.error(`Error handling get_clinics: ${error}`, ["websocket", "controller", "onMessage"]);
        this.sendError(ws, 'Failed to fetch clinics');
      }
      break;
      default:
        this.logger.error(`Unknown event: ${parsedData.event}`, ["websocket", "controller", "onMessage"]);
        this.sendError(ws, 'Unknown event type');
        break;
    }
  }
  
  private async handleAuthToken(ws: WebSocket, token: string): Promise<UserDTO | null> {
    const userDTO = await this.authService.authenticateWithToken(token);
    if (!userDTO) {
      this.logger.error('Invalid token', ["websocket", "controller", "onMessage"]);
      const message = { event: WEBSOCKET_EVENT.AUTH, data: { result: { success: false, error: 'Invalid token' } } };
      this.sendToClient(ws, JSON.stringify(message));
      return null;
    } else {
      const message = { event: WEBSOCKET_EVENT.AUTH, data: { result: { success: true } } };
      this.sendToClient(ws, JSON.stringify(message));
      return userDTO;
    }
  }

  public sendMessageToClient(ws: WebSocket, message: string): void {
    this.sendToClient(ws, message);
  }

  private sendError(ws: WebSocket, errorMessage: string): void {
    const errorResponse = JSON.stringify({ event: WEBSOCKET_EVENT.ERROR, data: { result: { success: false, error: errorMessage } } });
    this.sendToClient(ws, errorResponse);
  }
}

export default SocketServer;
