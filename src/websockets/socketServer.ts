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
        
        // Mock data with various wait times and distances
        const clinics = [
          {
            "name": "Queen's Medical & Pharmacy",
            "waitTime": "20 min",
            "distance": "0.5 km",
            "coordinate": {
              "latitude": 43.4690,
              "longitude": -79.7000
            }
          },
          {
            "name": "Oakville Trafalgar Memorial Hospital",
            "waitTime": "45 min",
            "distance": "2.0 km",
            "coordinate": {
              "latitude": 43.4670,
              "longitude": -79.6900
            }
          },
          // {
          //   "name": "Sheridan College Health Centre",
          //   "waitTime": "10 min",
          //   "distance": "0.1 km",
          //   "coordinate": {
          //     "latitude": 43.4689,
          //     "longitude": -79.6987
          //   }
          // },
          {
            "name": "Trafalgar Medical Clinic",
            "waitTime": "1 hour 15 min",
            "distance": "3.5 km",
            "coordinate": {
              "latitude": 43.4700,
              "longitude": -79.6800
            }
          },
          {
            "name": "Oakville Walk-In Clinic",
            "waitTime": "30 min",
            "distance": "4.0 km",
            "coordinate": {
              "latitude": 43.4650,
              "longitude": -79.7100
            }
          },
          {
            "name": "Burlington Medical Centre",
            "waitTime": "25 min",
            "distance": "12.0 km",
            "coordinate": {
              "latitude": 43.3800,
              "longitude": -79.7650
            }
          },
          {
            "name": "Mississauga Urgent Care",
            "waitTime": "35 min",
            "distance": "15.0 km",
            "coordinate": {
              "latitude": 43.5900,
              "longitude": -79.6500
            }
          },
          {
            "name": "Hamilton Health Clinic",
            "waitTime": "50 min",
            "distance": "25.0 km",
            "coordinate": {
              "latitude": 43.2500,
              "longitude": -79.8700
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
