
import { WEBSOCKET_EVENT } from '@walkinwatch/common/constants';
import type {
  UserDTO,
  WebsocketMessage,
} from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';
import { WebSocketServer } from '@walkinwatch/common/websockets';
import type WebSocket from 'ws';

import type AuthService from '@/services/authService';

type AddSessionCallback = (ws: WebSocket, userDTO: UserDTO) => void;
type RemoveSessionCallback = (ws: WebSocket) => void;

type NewConnectionCallback = (ws: WebSocket) => void;

type TimeSlot = {
  date: string;
  time: string;
  isAvailable: boolean;
};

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
    this.logger.info('Client connected', [], process.env.NODE_ENV !== 'production' || false);
    
    try {
      this.newConnectionCallback(ws);
    } catch (error) {
      this.logger.error(`Error in newConnectionCallback: ${error}`, [], process.env.NODE_ENV !== 'production' || false);
      ws.close(1011, 'Internal Server Error');
    }
  }

  protected onClose(ws: WebSocket, code: number, reason: Buffer): void {
    super.onClose(ws, code, reason);
    this.logger.info(`Client disconnected. Code: ${code}, Reason: ${reason.toString()}`, [], process.env.NODE_ENV !== 'production' || false);
    
    try {
      this.removeSessionCallback(ws);
    } catch (error) {
      this.logger.error(`Error in removeSessionCallback during onClose: ${error}`, [], process.env.NODE_ENV !== 'production' || false);
    }
  }

  protected async onMessage(ws: WebSocket, message: string): Promise<void> {
    this.logger.log(`Received message from the client: ${message}`, ['websocket', 'controller', 'onMessage']);

    let parsedData: WebsocketMessage;

    try {
      parsedData = JSON.parse(message);
    } catch (error) {
      this.logger.error(`Failed to parse message: ${error}`, ['websocket', 'controller', 'onMessage']);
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
          const generateTimeSlots = (date: string) => {
            if (Math.random() < 0.3) {
              return [];
            }

            const slots: TimeSlot[] = [];
            const times = [
              '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', 
              '10:30 AM', '11:00 AM', '11:30 AM', '1:00 PM', '1:30 PM',
              '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM',
            ];
          
            times.forEach(time => {
              if (Math.random() > 0.7) {
                slots.push({
                  date,
                  time,
                  isAvailable: true,
                });
              }
            });
            return slots;
          };

          const getClinicTimeSlots = () => {
            const slots = [];
            for (let i = 0; i < 7; i++) {
              const date = new Date();
              date.setDate(date.getDate() + i);
              slots.push(...generateTimeSlots(date.toISOString()));
            }
            return slots;
          };

          const clinics = [
            {
              id: '1',
              name: "Queen's Medical & Pharmacy",
              waitTime: '20 min',
              distance: '0.5 km',
              coordinate: {
                latitude: 43.4690,
                longitude: -79.7000,
              },
              rating: 4.5,
              numberOfRatings: 128,
              imageURL: 'https://lh3.googleusercontent.com/p/AF1QipPv3IZfZYJYWw7fZvXl5IkkBs1kP_DV7v6_wj7h=s680-w680-h510',
              address: '123 Queen Street, Oakville, ON L6H 2A1',
              isOpen: true,
              services: ['Walk-in Clinic', 'Pharmacy', 'Lab Services', 'Vaccinations'],
              phoneNumber: '(905) 555-0123',
              availableTimeSlots: getClinicTimeSlots(),
            },
            {
              id: '2',
              name: 'Oakville Trafalgar Memorial Hospital',
              waitTime: '45 min',
              distance: '2.0 km',
              coordinate: {
                latitude: 43.4670,
                longitude: -79.6900,
              },
              rating: 4.2,
              numberOfRatings: 356,
              imageURL: 'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?w=800',
              address: '3001 Hospital Gate, Oakville, ON L6M 0L8',
              isOpen: true,
              services: ['Emergency', 'Urgent Care', 'Diagnostics', 'Surgery'],
              phoneNumber: '(905) 555-0456',
              availableTimeSlots: getClinicTimeSlots(),
            },
            {
              id: '3',
              name: 'Trafalgar Medical Clinic',
              waitTime: '1 hour 15 min',
              distance: '3.5 km',
              coordinate: {
                latitude: 43.4700,
                longitude: -79.6800,
              },
              rating: 4.0,
              numberOfRatings: 89,
              imageURL: 'https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=800',
              address: '1235 Trafalgar Road, Oakville, ON L6H 3P1',
              isOpen: true,
              services: ['Family Practice', 'Walk-in Clinic', 'Pediatrics'],
              phoneNumber: '(905) 555-0789',
              availableTimeSlots: getClinicTimeSlots(),
            },
            {
              id: '4',
              name: 'Oakville Walk-In Clinic',
              waitTime: '30 min',
              distance: '4.0 km',
              coordinate: {
                latitude: 43.4650,
                longitude: -79.7100,
              },
              rating: 3.8,
              numberOfRatings: 167,
              imageURL: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=800',
              address: '789 Kerr Street, Oakville, ON L6K 3C6',
              isOpen: true,
              services: ['Walk-in Clinic', 'Minor Procedures', 'Vaccinations'],
              phoneNumber: '(905) 555-0321',
              availableTimeSlots: getClinicTimeSlots(),
            },
            {
              id: '5',
              name: 'Burlington Medical Centre',
              waitTime: '25 min',
              distance: '12.0 km',
              coordinate: {
                latitude: 43.3800,
                longitude: -79.7650,
              },
              rating: 4.3,
              numberOfRatings: 234,
              imageURL: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=800',
              address: '456 Guelph Line, Burlington, ON L7R 3M4',
              isOpen: true,
              services: ['Walk-in Clinic', 'Family Practice', 'Lab Services', 'X-Ray'],
              phoneNumber: '(905) 555-9876',
              availableTimeSlots: getClinicTimeSlots(),
            },
            {
              id: '6',
              name: 'Mississauga Urgent Care',
              waitTime: '35 min',
              distance: '15.0 km',
              coordinate: {
                latitude: 43.5900,
                longitude: -79.6500,
              },
              rating: 4.1,
              numberOfRatings: 412,
              imageURL: 'https://images.unsplash.com/photo-1519494080410-f9aa76cb4283?w=800',
              address: '2345 Hurontario Street, Mississauga, ON L5B 2E6',
              isOpen: true,
              services: ['Urgent Care', 'X-Ray', 'Lab Services', 'Minor Surgery'],
              phoneNumber: '(905) 555-6543',
              availableTimeSlots: getClinicTimeSlots(),
            },
            {
              id: '7',
              name: 'Hamilton Health Clinic',
              waitTime: '50 min',
              distance: '25.0 km',
              coordinate: {
                latitude: 43.2500,
                longitude: -79.8700,
              },
              rating: 3.9,
              numberOfRatings: 178,
              imageURL: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800',
              address: '567 Main Street West, Hamilton, ON L8P 1K6',
              isOpen: true,
              services: ['Walk-in Clinic', 'Family Practice', 'Pediatrics', 'Mental Health'],
              phoneNumber: '(905) 555-8765',
              availableTimeSlots: getClinicTimeSlots(),
            },
          ];

          const response = {
            event: WEBSOCKET_EVENT.CLINICS_UPDATE,
            data: {
              result: {
                success: true,
                clinics,
              },
            },
          };

          this.sendToClient(ws, JSON.stringify(response));
        } catch (error) {
          this.logger.error(`Error handling get_clinics: ${error}`, ['websocket', 'controller', 'onMessage']);
          this.sendError(ws, 'Failed to fetch clinics');
        }
        break;
      default:
        this.logger.error(`Unknown event: ${parsedData.event}`, ['websocket', 'controller', 'onMessage']);
        this.sendError(ws, 'Unknown event type');
        break;
    }
  }
  
  private async handleAuthToken(ws: WebSocket, token: string): Promise<UserDTO | null> {
    const userDTO = await this.authService.authenticateWithToken(token);
    if (!userDTO) {
      this.logger.error('Invalid token', ['websocket', 'controller', 'onMessage']);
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
