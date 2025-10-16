
import { WEBSOCKET_EVENT } from '@walkinwatch/common/constants';
import type {
  ClinicAvailabilitySlot,
  ClinicDTO,
  UserDTO,
  WebsocketMessage,
} from '@walkinwatch/common/types';
import { Logger } from '@walkinwatch/common/utils';
import { WebSocketServer } from '@walkinwatch/common/websockets';
import type WebSocket from 'ws';

import type AuthService from '@/services/authService';
import type { ClinicService } from '@/services/clinicService';

type AddSessionCallback = (ws: WebSocket, userDTO: UserDTO) => void;
type RemoveSessionCallback = (ws: WebSocket) => void;

type NewConnectionCallback = (ws: WebSocket) => void;

type Coordinates = {
  latitude: number;
  longitude: number;
};

type ClinicListingPayload = {
  id: string;
  name: string;
  waitTime: string;
  distance: string;
  timezone: string;
  coordinate: Coordinates;
  rating: number;
  numberOfRatings: number;
  imageURL: string | null;
  address: string;
  isOpen: boolean;
  services: string[];
  phoneNumber: string;
  availableTimeSlots: ClinicAvailabilitySlot[];
  bookingHorizonDays: number | null;
};

type SocketServerConfig = {
  authService: AuthService;
  clinicService: ClinicService;
  port: number;
  path: string;
  addSessionCallback: AddSessionCallback;
  removeSessionCallback: RemoveSessionCallback;
  newConnectionCallback: NewConnectionCallback;
};

class SocketServer extends WebSocketServer {
  private authService: AuthService;
  private clinicService: ClinicService;

  private addSessionCallback: AddSessionCallback;
  private removeSessionCallback: RemoveSessionCallback;
  private newConnectionCallback: NewConnectionCallback;
  private readonly clients: Set<WebSocket> = new Set();
  private readonly clientLocations: Map<WebSocket, Coordinates | null> = new Map();

  constructor({
    authService,
    clinicService,
    port,
    path,
    addSessionCallback,
    removeSessionCallback,
    newConnectionCallback,
  }: SocketServerConfig) {
    super(port, path);
    this.authService = authService;
    this.clinicService = clinicService;
    this.addSessionCallback = addSessionCallback;
    this.removeSessionCallback = removeSessionCallback;
    this.newConnectionCallback = newConnectionCallback;

    this.logger = new Logger('output/socketServer.log', ['SocketServer'], process.env.NODE_ENV !== 'production' || false);
    this.logger.system(`Websocket server is running on port ${port}`, [], process.env.NODE_ENV !== 'production' || false);
  }

  protected onConnection(ws: WebSocket): void {
    super.onConnection(ws);
    this.logger.info('Client connected', [], process.env.NODE_ENV !== 'production' || false);
    this.clients.add(ws);
    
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
    this.clients.delete(ws);
    this.clientLocations.delete(ws);
    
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
          const requesterLocation = this.extractLocation(parsedData.data);
          await this.emitClinicsUpdate(ws, requesterLocation);
          this.clientLocations.set(ws, requesterLocation ?? null);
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
  
  private extractLocation(data: unknown): Coordinates | null {
    if (!data || typeof data !== 'object') {
      return null;
    }

    const payload = data as Record<string, unknown>;
    const latitude = this.toNumber(payload.latitude);
    const longitude = this.toNumber(payload.longitude);

    if (latitude === null || longitude === null) {
      return null;
    }

    return { latitude, longitude };
  }

  private toNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string') {
      const parsed = Number.parseFloat(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return null;
  }

  private buildClinicPayload(
    clinic: ClinicDTO,
    requesterLocation: Coordinates | null,
  ): ClinicListingPayload | null {
    const clinicLocation = clinic.metadata?.location;

    if (
      !clinicLocation ||
      typeof clinicLocation.latitude !== 'number' ||
      typeof clinicLocation.longitude !== 'number'
    ) {
      this.logger.warn(
        `Clinic ${clinic.id} missing location metadata`,
        ['websocket', 'controller', 'clinics_get'],
        process.env.NODE_ENV !== 'production' || false,
      );
      return null;
    }

    const waitTime = this.formatWaitTime(clinic.metadata?.waitTimeMinutes);
    const distance = this.formatDistance(requesterLocation, clinic);
    const services = this.sanitizeServices(clinic.metadata?.services);
    const availableTimeSlots = this.normalizeTimeSlots(clinic.metadata?.availableTimeSlots);
    const timezone = typeof clinic.timezone === 'string' && clinic.timezone.trim().length > 0
      ? clinic.timezone
      : 'UTC';

    return {
      id: clinic.id,
      name: clinic.name,
      waitTime,
      distance,
      timezone,
      coordinate: {
        latitude: clinicLocation.latitude,
        longitude: clinicLocation.longitude,
      },
      rating: typeof clinic.metadata?.rating === 'number' ? clinic.metadata.rating : 0,
      numberOfRatings: typeof clinic.metadata?.numberOfRatings === 'number'
        ? clinic.metadata.numberOfRatings
        : 0,
      imageURL: clinic.metadata?.imageUrl ?? null,
      address: this.formatAddress(clinic),
      isOpen: clinic.metadata?.isOpen ?? true,
      services,
      phoneNumber: clinic.phoneNumber ?? 'Phone not available',
      availableTimeSlots,
      bookingHorizonDays: typeof clinic.metadata?.bookingHorizonDays === 'number'
        ? clinic.metadata.bookingHorizonDays
        : null,
    };
  }

  private formatAddress(clinic: ClinicDTO): string {
    const segments: string[] = [];
    const pushSegment = (value?: string | null): void => {
      if (value && value.trim().length > 0) {
        segments.push(value.trim());
      }
    };

    pushSegment(clinic.addressLine1);
    pushSegment(clinic.addressLine2);

    const cityProvince = [clinic.city, clinic.province]
      .map(value => (typeof value === 'string' ? value.trim() : ''))
      .filter(value => value.length > 0)
      .join(', ');
    if (cityProvince) {
      segments.push(cityProvince);
    }

    const postalCountry = [clinic.postalCode, clinic.country]
      .map(value => (typeof value === 'string' ? value.trim() : ''))
      .filter(value => value.length > 0)
      .join(' ');
    if (postalCountry) {
      segments.push(postalCountry);
    }

    return segments.length > 0 ? segments.join(', ') : 'Address not available';
  }

  private sanitizeServices(services?: string[] | null): string[] {
    if (!Array.isArray(services)) {
      return [];
    }

    return services
      .map(service => (typeof service === 'string' ? service.trim() : ''))
      .filter(service => service.length > 0);
  }

  private normalizeTimeSlots(
    slots?: ClinicAvailabilitySlot[] | null,
  ): ClinicAvailabilitySlot[] {
    if (!Array.isArray(slots)) {
      return [];
    }

    return slots
      .filter(slot => slot && typeof slot.date === 'string' && typeof slot.time === 'string')
      .map(slot => ({
        date: slot.date,
        time: slot.time,
        isAvailable: slot.isAvailable !== false,
      }));
  }

  private formatWaitTime(minutes?: number | null): string {
    if (typeof minutes !== 'number' || Number.isNaN(minutes)) {
      return 'N/A';
    }

    const normalized = Math.max(0, Math.round(minutes));
    return `${normalized} min`;
  }

  private formatDistance(requesterLocation: Coordinates | null, clinic: ClinicDTO): string {
    const clinicLocation = clinic.metadata?.location;
    if (!requesterLocation || !clinicLocation) {
      return '--';
    }

    const distanceKm = this.calculateDistanceKm(requesterLocation, clinicLocation);
    if (!Number.isFinite(distanceKm)) {
      return '--';
    }

    if (distanceKm < 1) {
      return `${Math.round(distanceKm * 1000)} m`;
    }

    return `${distanceKm < 10 ? distanceKm.toFixed(1) : distanceKm.toFixed(0)} km`;
  }

  private calculateDistanceKm(from: Coordinates, to: Coordinates): number {
    const earthRadiusKm = 6371;
    const dLat = this.degToRad(to.latitude - from.latitude);
    const dLon = this.degToRad(to.longitude - from.longitude);
    const lat1Rad = this.degToRad(from.latitude);
    const lat2Rad = this.degToRad(to.latitude);

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1Rad) * Math.cos(lat2Rad);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return earthRadiusKm * c;
  }

  private degToRad(value: number): number {
    return value * (Math.PI / 180);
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

  public async broadcastClinicAvailability(changedClinicId?: string): Promise<void> {
    const clients = Array.from(this.clients);
    await Promise.all(clients.map(async (client) => {
      if (!this.clientLocations.has(client)) {
        return;
      }

      const location = this.clientLocations.get(client) ?? null;

      try {
        await this.emitClinicsUpdate(client, location, changedClinicId);
      } catch (error) {
        this.logger.error(
          `Failed to broadcast clinic availability: ${error}`,
          ['websocket', 'broadcast', 'clinics_update'],
        );
      }
    }));
  }

  private sendError(ws: WebSocket, errorMessage: string): void {
    const errorResponse = JSON.stringify({ event: WEBSOCKET_EVENT.ERROR, data: { result: { success: false, error: errorMessage } } });
    this.sendToClient(ws, errorResponse);
  }

  private async emitClinicsUpdate(
    ws: WebSocket,
    requesterLocation: Coordinates | null,
    changedClinicId?: string,
  ): Promise<void> {
    const clinics = await this.clinicService.listActiveClinics();
    const payload = clinics
      .map((clinic) => this.buildClinicPayload(clinic, requesterLocation))
      .filter((clinic): clinic is ClinicListingPayload => clinic !== null);

    const response = {
      event: WEBSOCKET_EVENT.CLINICS_UPDATE,
      data: {
        result: {
          success: true,
          clinics: payload,
        },
      },
    };

    this.logger.info(
      `Returning ${payload.length} clinics to client`,
      ['websocket', 'controller', 'clinics_get'],
      process.env.NODE_ENV !== 'production' || false,
    );
    if (changedClinicId) {
      this.logger.debug(
        `Availability update triggered by clinic ${changedClinicId}`,
        ['websocket', 'controller', 'clinics_get'],
        process.env.NODE_ENV !== 'production' || false,
      );
    }

    this.sendToClient(ws, JSON.stringify(response));
  }
}

export default SocketServer;
