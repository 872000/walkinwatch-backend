//version 1 :

// import TokenService from "../services/tokenService";
// import { SERVICE_NAME } from '@walkinwatch/common/constants';
// import type {
//   EnvConfig,
//   UserDTO,
// } from '@walkinwatch/common/types';
// import { Logger } from '@walkinwatch/common/utils';
// import { WebSocket } from 'ws';

// import SocketServer from './socketServer';

// import type AuthService from '@/services/authService';
// import type { ClinicService } from '@/services/clinicService';

// class WebSocketManager {
//   private logger: Logger;
//   private readonly serviceSocketServer: SocketServer;

//   // Manage connections one a parent level respective to services
//   private readonly connectionMap: Map<WebSocket, string | null> = new Map();

//   public constructor(authService: AuthService, clinicService: ClinicService, envConfig: EnvConfig) {
//     this.logger = new Logger(
//       'output/webSocketManager.log',
//       ['WebSocketManager'],
//       process.env.NODE_ENV !== 'production' || false,
//     );

//     this.serviceSocketServer = new SocketServer({
//       authService,
//       clinicService,
//       port: envConfig.port[SERVICE_NAME.GATEWAY_WS],
//       path: envConfig.path[SERVICE_NAME.GATEWAY_WS],
//       addSessionCallback: this.addSession.bind(this),
//       removeSessionCallback: this.removeSession.bind(this),
//       newConnectionCallback: this.handleNewConnection.bind(this),
//     });
//   }

//   constructor(authService, envConfig) {
//   this.tokenService = new TokenService(prismaOrDbInstance);
// }W

//   private handleNewConnection(ws: WebSocket): void {
//     this.connectionMap.set(ws, null);
//     void this.logger.log('New client connected and added to connection map as unauthenticated.', ['handleNewConnection']);

//     ws.on('close', () => {
//       this.removeSession(ws);
//     });
//   }

//   private addSession(ws: WebSocket, userDTO: UserDTO): void {
//     if (!this.connectionMap.has(ws)) {
//       void this.logger.warn('Attempted to add session for a WebSocket that is not tracked.', ['addSession']);
//       return;
//     }

//     const token = userDTO.token;

//     if (!token) {
//       void this.logger.warn('Attempted to add session with missing token.', ['addSession']);
//       return;
//     }

//     this.connectionMap.set(ws, token);
//     void this.logger.log(`Session added for token: ${token.slice(0, 5)}...`, ['addSession']);
//   }

//   private removeSession(ws: WebSocket): void {
//     const token = this.connectionMap.get(ws);
//     if (token) {
//       this.connectionMap.delete(ws);
//       void this.logger.log(`Session removed for token: ${token.slice(0, 5)}...`, ['removeSession']);
//     } else {
//       this.connectionMap.delete(ws);
//       void this.logger.log('Unauthenticated WebSocket connection removed.', ['removeSession']);
//     }

//     if (ws.readyState !== WebSocket.CLOSED) {
//       ws.close();
//     }
//   }

//   public async notifyClinicAvailabilityChanged(clinicId: string): Promise<void> {
//     try {
//       await this.serviceSocketServer.broadcastClinicAvailability(clinicId);
//     } catch (error) {
//       const message = error instanceof Error ? error.message : String(error);
//       this.logger.warn(
//         `Failed to broadcast clinic availability change: ${message}`,
//         ['notifyClinicAvailabilityChanged'],
//         process.env.NODE_ENV !== 'production' || false,
//       );
//     }
//   }

// }


// export default WebSocketManager;


//version #2:


// import { TokenService } from "@/services/tokenService";
// import { SERVICE_NAME } from "@walkinwatch/common/constants";
// import type { EnvConfig, UserDTO } from "@walkinwatch/common/types";
// import { Logger } from "@walkinwatch/common/utils";
// import { WebSocket } from "ws";

// import SocketServer from "./socketServer";

// import type AuthService from "@/services/authService";
// import type { ClinicService } from "@/services/clinicService";
// import { TokenRepository } from "@/repositories/tokenRepository";
// import { getDb } from "@/utils/db";    


// class WebSocketManager {
//   private logger: Logger;
//   private readonly serviceSocketServer: SocketServer;

//   private readonly connectionMap: Map<WebSocket, string | null> = new Map();

//   constructor(
//     authService: AuthService,
//     clinicService: ClinicService,
//     envConfig: EnvConfig
//   ) {
//     this.logger = new Logger(
//       "output/webSocketManager.log",
//       ["WebSocketManager"],
//       process.env.NODE_ENV !== "production"
//     );

//     const tokenRepository = new TokenRepository(getDb());
//     const tokenService = new TokenService(tokenRepository);

//     this.serviceSocketServer = new SocketServer({
//       authService,
//       clinicService,
//       port: envConfig.port[SERVICE_NAME.GATEWAY_WS],
//       path: envConfig.path[SERVICE_NAME.GATEWAY_WS],
//       addSessionCallback: this.addSession.bind(this),
//       removeSessionCallback: this.removeSession.bind(this),
//       newConnectionCallback: this.handleNewConnection.bind(this)
//       // ❗ tokenService removed (SocketServer doesn't support it yet)
//     });
//   }

//   private handleNewConnection(ws: WebSocket): void {
//     this.connectionMap.set(ws, null);
//     ws.on("close", () => this.removeSession(ws));
//   }

//   private addSession(ws: WebSocket, userDTO: UserDTO): void {
//     this.connectionMap.set(ws, userDTO.token ?? null);
//   }

//   private removeSession(ws: WebSocket): void {
//     this.connectionMap.delete(ws);
//     if (ws.readyState !== WebSocket.CLOSED) ws.close();
//   }

//   private async handleCreateToken(payload: any) {
//   return await this.tokenService.createToken(
//     payload.clinicId,
//     payload.patientName ?? "Anonymous"
//   );
// }

// private async handleUpdateToken(payload: any) {
//   await this.tokenService.updateTokenStatus(payload.tokenId, payload.status);
//   return { tokenId: payload.tokenId, status: payload.status };
// }

// private async handleDeleteToken(tokenId: string) {
//   await this.tokenService.deleteToken(tokenId);
//   return true;
// }

// private async broadcastTokenUpdate(payload: any) {
//   this.broadcast({
//     event: WEBSOCKET_EVENT.TOKEN_UPDATE,
//     data: { result: { success: true, token: payload } }
//   });
// }

// private async broadcastTokenRemoval(tokenId: string) {
//   this.broadcast({
//     event: WEBSOCKET_EVENT.TOKEN_REMOVAL,
//     data: { result: { success: true, tokenId } }
//   });
// }



//   async notifyClinicAvailabilityChanged(clinicId: string) {
//     await this.serviceSocketServer.broadcastClinicAvailability(clinicId);
//   }
// }

// export default WebSocketManager;


//Version #3:

// import { TokenService } from "@/services/tokenService";
// import { SERVICE_NAME, WEBSOCKET_EVENT } from "@walkinwatch/common/constants";
// import type { EnvConfig, UserDTO } from "@walkinwatch/common/types";
// import { Logger } from "@walkinwatch/common/utils";
// import { WebSocket } from "ws";

// import type { WebsocketMessage } from "@walkinwatch/common/types";

// import SocketServer from "./socketServer";

// import type AuthService from "@/services/authService";
// import type { ClinicService } from "@/services/clinicService";
// import { TokenRepository } from "@/repositories/tokenRepository";
// import { getDb } from "@/utils/db";


// class WebSocketManager {
//   private logger: Logger;
//   private readonly serviceSocketServer: SocketServer;

//   /** 👈 FIX – Token service MUST be stored */
//   private tokenService: TokenService;

//   private readonly connectionMap: Map<WebSocket, string | null> = new Map();

//   constructor(
//     authService: AuthService,
//     clinicService: ClinicService,
//     envConfig: EnvConfig
//   ) {
//     this.logger = new Logger(
//       "output/webSocketManager.log",
//       ["WebSocketManager"],
//       process.env.NODE_ENV !== "production"
//     );

//     /** ✅ Create Token Service */
//     const tokenRepository = new TokenRepository(getDb());
//     this.tokenService = new TokenService(tokenRepository);

//     /** ✅ Initialize SocketServer */
//     this.serviceSocketServer = new SocketServer({
//   authService,
//   clinicService,
//   port: envConfig.port[SERVICE_NAME.GATEWAY_WS],
//   path: envConfig.path[SERVICE_NAME.GATEWAY_WS],
//   addSessionCallback: this.addSession.bind(this),
//   removeSessionCallback: this.removeSession.bind(this),
//   newConnectionCallback: this.handleNewConnection.bind(this),
//   messageCallback: this.handleMessage.bind(this)
// });

//   }


//   private handleNewConnection(ws: WebSocket): void {
//     this.connectionMap.set(ws, null);
//     ws.on("close", () => this.removeSession(ws));
//   }

//   private addSession(ws: WebSocket, userDTO: UserDTO): void {
//     this.connectionMap.set(ws, userDTO?.token ?? null);
//   }

//   private removeSession(ws: WebSocket): void {
//     this.connectionMap.delete(ws);
//     if (ws.readyState !== WebSocket.CLOSED) ws.close();
//   }

//   /** ------------------------------------------------------------------
//    * TOKEN FLOW HANDLERS (Used by SocketServer)
//    * ------------------------------------------------------------------ */

//   async handleCreateToken(payload: any) {
//     return await this.tokenService.createToken(
//       payload.clinicId,
//       payload.patientName ?? "Anonymous"
//     );
//   }

//   async handleUpdateToken(payload: any) {
//     await this.tokenService.updateTokenStatus(payload.tokenId, payload.status);
//     return { tokenId: payload.tokenId, status: payload.status };
//   }

//   async handleDeleteToken(tokenId: string) {
//     await this.tokenService.deleteToken(tokenId);
//     return true;
//   }

//   /** ------------------------------------------------------------------
//    * 🔥 BROADCAST HELPERS
//    * ------------------------------------------------------------------ */
//   private broadcastToAll(message: any) {
//     this.serviceSocketServer.broadcastRaw(JSON.stringify(message));
//   }

//   async broadcastTokenUpdate(token: any) {
//     this.broadcastToAll({
//       event: WEBSOCKET_EVENT.TOKEN_UPDATE,
//       data: { result: { success: true, token } },
//     });
//   }

//   async broadcastTokenRemoval(tokenId: string) {
//     this.broadcastToAll({
//       event: WEBSOCKET_EVENT.TOKEN_REMOVAL,
//       data: { result: { success: true, tokenId } },
//     });
//   }

//   async notifyClinicAvailabilityChanged(clinicId: string) {
//     await this.serviceSocketServer.broadcastClinicAvailability(clinicId);
//   }

//   async handleMessage(ws: WebSocket, msg?: WebsocketMessage) {
//   if (!msg) return;

//   if (msg.event === WEBSOCKET_EVENT.TOKEN_FLOW) {
//     const payload = msg.data;

//     if (!payload?.action) return;

//     if (payload.action === "create_token") {
//       const created = await this.handleCreateToken(payload);
//       await this.broadcastTokenUpdate(created);
//     }

//     if (payload.action === "update_token") {
//       const updated = await this.handleUpdateToken(payload);
//       await this.broadcastTokenUpdate(updated);
//     }

//     if (payload.action === "delete_token") {
//       await this.handleDeleteToken(payload.tokenId);
//       await this.broadcastTokenRemoval(payload.tokenId);
//     }
//   }
// }

// }

// export default WebSocketManager;


//Version #4:


// walkinwatch-backend/src/websockets/websocketManager.ts

// import { WebSocketServer, WebSocket } from "ws";

// import { WebSocketServer, WebSocket, RawData } from "ws";


// import { SERVICE_NAME, WEBSOCKET_EVENT } from "@walkinwatch/common/constants";
// import type { EnvConfig } from "@walkinwatch/common/types";

// import type AuthService from "../services/authService";
// import { ClinicService } from "../services/clinicService";

// /**
//  * Shape of messages sent over the wire.
//  * This is intentionally very generic so we don't fight types everywhere.
//  */
// export interface WsEnvelope {
//   event: string;
//   data?: any;
// }

// /**
//  * Actions used inside TOKEN_FLOW messages.
//  */
// export type TokenFlowAction =
//   | "create_token"
//   | "update_token"
//   | "delete_token"
//   | "token_created"
//   | "token_updated"
//   | "token_deleted";

// /**
//  * Shape of the payload carried by TOKEN_FLOW events.
//  */
// export type TokenFlowPayload =
//   | { action: "create_token"; [key: string]: any }
//   | { action: "update_token"; [key: string]: any }
//   | { action: "delete_token"; tokenId: string }
//   | { action: "token_created"; token: any }
//   | { action: "token_updated"; token: any }
//   | { action: "token_deleted"; tokenId: string };

// /**
//  * WebSocketManager
//  *
//  * Owns a WebSocketServer and routes messages:
//  *  - TOKEN_FLOW: realtime token updates for walk-in queue
//  *  - CLINICS_GET / CLINICS_UPDATE: realtime clinic list
//  */
// class WebSocketManager {
//   private readonly wss: WebSocketServer;

//   // We keep references for future auth / domain integration,
//   // but this class works even if we don't use them yet.
//   // eslint-disable-next-line @typescript-eslint/no-unused-vars
//   constructor(
//     private readonly authService: AuthService,
//     private readonly clinicService: ClinicService,
//     private readonly envConfig: EnvConfig
//   ) {
//     const wsPort =
//       this.envConfig.port?.[SERVICE_NAME.GATEWAY_WS] ??
//       this.envConfig.port?.[SERVICE_NAME.GATEWAY_REST] ?? // fallback
//       3002;

//     this.wss = new WebSocketServer({
//       port: wsPort,
//       path: "/ws",
//     });

//     this.wss.on("connection", this.handleConnection);

//     // Just for visibility in the backend logs
//     // eslint-disable-next-line no-console
//     console.log(
//       `✅ WebSocket server listening on ws://localhost:${wsPort}/ws`
//     );
//   }

//   public async notifyClinicAvailabilityChanged(clinicId: string): Promise<void> {
//     await this.socketServer.broadcastClinicAvailability(clinicId);
//   }
//   /**
//    * Handle new client connection
//    */
//   private handleConnection = (socket: WebSocket): void => {
//     // eslint-disable-next-line no-console
//     console.log("WS: client connected");

//     socket.on("message", (raw) => this.handleRawMessage(socket, raw));
//     socket.on("close", () => {
//       // eslint-disable-next-line no-console
//       console.log("WS: client disconnected");
//     });
//     socket.on("error", (err) => {
//       // eslint-disable-next-line no-console
//       console.error("WS: client error", err);
//     });
//   };

//   /**
//    * Parse raw message and route by `event`.
//    */
//   private async handleRawMessage(socket: WebSocket, raw: RawData) {
//     let message: WsEnvelope;

//     try {
//       message = JSON.parse(raw.toString()) as WsEnvelope;
//     } catch (error) {
//       this.sendError(socket, "Invalid JSON payload");
//       return;
//     }

//     if (!message || typeof message !== "object" || typeof message.event !== "string") {
//       this.sendError(socket, "Malformed message envelope");
//       return;
//     }

//     switch (message.event) {
//       case WEBSOCKET_EVENT.TOKEN_FLOW:
//         await this.handleTokenFlow(socket, message.data as TokenFlowPayload);
//         break;

//       case WEBSOCKET_EVENT.CLINICS_GET:
//         await this.handleClinicsGet(socket, message.data);
//         break;

//       default:
//         this.sendError(socket, `Unknown event: ${message.event}`);
//         break;
//     }
//   }

//   // ---------------------------------------------------------------------------
//   // TOKEN_FLOW channel
//   // ---------------------------------------------------------------------------

//   /**
//    * Handle TOKEN_FLOW messages from clients.
//    *
//    * The frontend currently sends:
//    *   { event: TOKEN_FLOW, data: { action: "create_token" | "update_token" | "delete_token", ... } }
//    */
//   private async handleTokenFlow(socket: WebSocket, payload: TokenFlowPayload) {
//     const action = payload?.action as TokenFlowAction | undefined;

//     switch (action) {
//       case "create_token": {
//         // TODO: integrate with WalkInService or database if needed.
//         // For now, we simply echo to all clients as "token_created".

//         const token = { ...payload, action: undefined };

//         this.broadcastTokenFlow({
//           action: "token_created",
//           token,
//         });

//         break;
//       }

//       case "update_token": {
//         const token = { ...payload, action: undefined };

//         this.broadcastTokenFlow({
//           action: "token_updated",
//           token,
//         });

//         break;
//       }

//       case "delete_token": {
//         const tokenId = (payload as { tokenId: string }).tokenId;

//         if (!tokenId) {
//           this.sendError(socket, "Missing tokenId for delete_token");
//           return;
//         }

//         this.broadcastTokenFlow({
//           action: "token_deleted",
//           tokenId,
//         });

//         break;
//       }

//       default: {
//         this.sendError(socket, `Unknown TOKEN_FLOW action: ${String(action)}`);
//         break;
//       }
//     }
//   }

//   /**
//    * Broadcast a TOKEN_FLOW update to all connected clients.
//    */
//   public broadcastTokenFlow(message: Extract<TokenFlowPayload,
//     { action: "token_created" | "token_updated" | "token_deleted" }
//   >): void {
//     const envelope: WsEnvelope = {
//       event: WEBSOCKET_EVENT.TOKEN_FLOW,
//       data: message,
//     };

//     const serialized = JSON.stringify(envelope);

//     this.wss.clients.forEach((client) => {
//       if (client.readyState === WebSocket.OPEN) {
//         client.send(serialized);
//       }
//     });
//   }

//   // ---------------------------------------------------------------------------
//   // Clinic realtime channel
//   // ---------------------------------------------------------------------------

//   /**
//    * Handle CLINICS_GET requests.
//    *
//    * `payload` may contain a location object, but we keep it as `any`
//    * to avoid tight coupling here.
//    */
//   private async handleClinicsGet(socket: WebSocket, payload: any) {
//     try {
//       // If your ClinicService has location-aware APIs, plug them in here.
//       // Example (adjust the method name to match your actual service):
//       //
//       // const clinics = await this.clinicService.getRealtimeClinics(payload);
//       //
//       // For now we just call a generic `listClinics` if it exists, otherwise [].

//       let clinics: any[] = [];

//       const serviceAny = this.clinicService as any;

//       if (typeof serviceAny.getRealtimeClinics === "function") {
//         clinics = await serviceAny.getRealtimeClinics(payload);
//       } else if (typeof serviceAny.listClinics === "function") {
//         clinics = await serviceAny.listClinics();
//       }

//       const envelope: WsEnvelope = {
//         event: WEBSOCKET_EVENT.CLINICS_UPDATE,
//         data: {
//           result: {
//             clinics,
//           },
//         },
//       };

//       socket.send(JSON.stringify(envelope));
//     } catch (error) {
//       this.sendError(socket, "Failed to fetch clinic realtime listing", error);
//     }
//   }

  
//   /**
//    * Broadcast a clinics update to all clients.
//    * Can be called from ClinicService when something changes.
//    */
//   public broadcastClinicsUpdate(data: any): void {
//     const envelope: WsEnvelope = {
//       event: WEBSOCKET_EVENT.CLINICS_UPDATE,
//       data,
//     };

//     const serialized = JSON.stringify(envelope);

//     this.wss.clients.forEach((client) => {
//       if (client.readyState === WebSocket.OPEN) {
//         client.send(serialized);
//       }
//     });
//   }

//   // ---------------------------------------------------------------------------
//   // Utilities
//   // ---------------------------------------------------------------------------

//   private sendError(socket: WebSocket, message: string, details?: unknown): void {
//     const envelope: WsEnvelope = {
//       event: WEBSOCKET_EVENT.ERROR,
//       data: {
//         message,
//         details,
//       },
//     };

//     try {
//       socket.send(JSON.stringify(envelope));
//     } catch {
//       // ignore
//     }
//   }

  
// }

// export default WebSocketManager;

//Version #5 :


// // src/websockets/websocketManager.ts

// import { SERVICE_NAME, WEBSOCKET_EVENT } from "@walkinwatch/common/constants";
// import type { EnvConfig, UserDTO, WebsocketMessage } from "@walkinwatch/common/types";
// import { Logger } from "@walkinwatch/common/utils";
// import type WebSocket from "ws";

// import SocketServer from "./socketServer";
// import type AuthService from "@/services/authService";
// import type { ClinicService } from "@/services/clinicService";

// // What AppointmentService expects
// export interface ClinicAvailabilityPublisher {
//   notifyClinicAvailabilityChanged(clinicId: string): Promise<void>;
// }

// class WebSocketManager implements ClinicAvailabilityPublisher {
//   private readonly logger: Logger;
//   private readonly socketServer: SocketServer;

//   // Optional: track authenticated sessions
//   private readonly sessions = new Map<WebSocket, UserDTO>();

//   constructor(
//     private readonly authService: AuthService,
//     private readonly clinicService: ClinicService,
//     private readonly envConfig: EnvConfig,
//   ) {
//     this.logger = new Logger(
//       "output/websocketManager.log",
//       ["WebSocketManager"],
//       process.env.NODE_ENV !== "production" || false,
//     );

//     this.socketServer = new SocketServer({
//       authService: this.authService,
//       clinicService: this.clinicService,
//       port: this.envConfig.port[SERVICE_NAME.GATEWAY_WS],
//       path: "/ws",
//       addSessionCallback: this.handleAddSession,
//       removeSessionCallback: this.handleRemoveSession,
//       newConnectionCallback: this.handleNewConnection,
//       messageCallback: this.handleParsedMessage,
//     });

//     // Underlying SocketServer constructor + base class will bind to the port.
//     this.logger.system(
//       `WebSocketManager initialized on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_WS]}`,
//       [],
//       process.env.NODE_ENV !== "production" || false,
//     );
//   }

//   // ---------------------------------------------------------------------------
//   // ClinicAvailabilityPublisher implementation
//   // ---------------------------------------------------------------------------

//   public async notifyClinicAvailabilityChanged(clinicId: string): Promise<void> {
//     await this.socketServer.broadcastClinicAvailability(clinicId);
//   }

//   // Optionally expose a raw broadcast helper if you ever need it
//   public broadcastRaw(message: string): void {
//     this.socketServer.broadcastRaw(message);
//   }

//   // ---------------------------------------------------------------------------
// // Broadcast a message to all clients for a specific clinic
// // ---------------------------------------------------------------------------
// public broadcastToClinic(clinicId: string, event: any) {
//   const message = JSON.stringify({
//     event: WEBSOCKET_EVENT.TOKEN_FLOW,   // matches your WS schema
//     data: event,
//   });

//   try {
//     // If SocketServer exposes a "clinic availability" broadcast,
//     // use it as a clinic-scoped channel
//     if (typeof this.socketServer.broadcastClinicAvailability === "function") {
//       this.socketServer.broadcastClinicAvailability(clinicId);
//     }

//     // Always broadcast our message to all connected WS clients.
//     // Frontend filters by clinicId so this is safe.
//     this.socketServer.broadcastRaw(message);
//   } catch (err) {
//     this.logger.error(
//       `Failed to broadcast to clinic ${clinicId}: ${String(err)}`,
//       ["ws", "broadcast"]
//     );
//   }
// }


//   // ---------------------------------------------------------------------------
//   // Callbacks wired into SocketServer
//   // ---------------------------------------------------------------------------

//   private handleAddSession = (socket: WebSocket, user: UserDTO): void => {
//     this.sessions.set(socket, user);
//     this.logger.info(
//       `Session added for user ${user.id}`,
//       ["websocket", "session"],
//       process.env.NODE_ENV !== "production" || false,
//     );
//   };

//   private handleRemoveSession = (socket: WebSocket): void => {
//     if (this.sessions.has(socket)) {
//       this.sessions.delete(socket);
//       this.logger.info(
//         "Session removed",
//         ["websocket", "session"],
//         process.env.NODE_ENV !== "production" || false,
//       );
//     }
//   };

//   private handleNewConnection = (socket: WebSocket): void => {
//     this.logger.info(
//       "New WebSocket connection",
//       ["websocket", "connection"],
//       process.env.NODE_ENV !== "production" || false,
//     );
//     // If you want per-connection setup, do it here.
//   };

//   private handleParsedMessage = (
//     socket: WebSocket,
//     message: WebsocketMessage,
//   ): void => {
//     // Right now we only forward TOKEN_FLOW messages from SocketServer.
//     if (message.event === WEBSOCKET_EVENT.TOKEN_FLOW) {
//       this.handleTokenFlowMessage(socket, message);
//       return;
//     }

//     this.logger.debug(
//       `Unhandled WS message event: ${String(message.event)}`,
//       ["websocket", "manager"],
//       process.env.NODE_ENV !== "production" || false,
//     );
//   };

//   // ---------------------------------------------------------------------------
//   // Token flow handling (simplified echo + hook for future business logic)
//   // ---------------------------------------------------------------------------

//   private handleTokenFlowMessage(
//     socket: WebSocket,
//     message: WebsocketMessage,
//   ): void {
//     this.logger.debug(
//       `TOKEN_FLOW message received: ${JSON.stringify(message)}`,
//       ["websocket", "token_flow"],
//       process.env.NODE_ENV !== "production" || false,
//     );

    

//     // TODO: integrate with WalkInService / token domain logic.
//     // For now we just echo a simple ack so the frontend sees something.

//     const response = {
//       event: WEBSOCKET_EVENT.TOKEN_FLOW,
//       data: {
//         result: {
//           success: true,
//           echo: message.data ?? null,
//         },
//       },
//     };

//     this.socketServer.sendMessageToClient(socket, JSON.stringify(response));
//   }
// }

// export default WebSocketManager;


//Version #6 :

// src/websockets/websocketManager.ts


// src/websockets/websocketManager.ts

import { SERVICE_NAME } from "@walkinwatch/common/constants";
import type { EnvConfig, UserDTO, WebsocketMessage } from "@walkinwatch/common/types";
import { Logger } from "@walkinwatch/common/utils";
import type WebSocket from "ws";

import SocketServer from "./socketServer";
import type AuthService from "@/services/authService";
import type { ClinicService } from "@/services/clinicService";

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
      "output/websocketManager.log",
      ["WebSocketManager"],
      process.env.NODE_ENV !== "production"
    );

    this.socketServer = new SocketServer({
      authService: this.authService,
      clinicService: this.clinicService,
      port: this.envConfig.port[SERVICE_NAME.GATEWAY_WS],
      path: "/ws",
      addSessionCallback: this.handleAddSession,
      removeSessionCallback: this.handleRemoveSession,
      newConnectionCallback: this.handleNewConnection,
      messageCallback: this.handleParsedMessage,
    });

    this.logger.system(
      `WebSocketManager initialized on port ${this.envConfig.port[SERVICE_NAME.GATEWAY_WS]}`,
      [],
      process.env.NODE_ENV !== "production"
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
        ["ws", "broadcast"]
      );
    }
  }

  // ---------------------------------------------------------------------------
  // PRE-BUILT HELPERS
  // ---------------------------------------------------------------------------
  public broadcastCallNext(clinicId: string, ticket: any) {
    this.broadcastToClinic(clinicId, {
      type: "CALL_NEXT",
      data: ticket,
    });
  }

  public broadcastQueueSnapshot(clinicId: string, snapshot: any) {
    this.broadcastToClinic(clinicId, {
      type: "QUEUE_SNAPSHOT",
      payload: snapshot,
    });
  }

  // ---------------------------------------------------------------------------
  // SocketServer callbacks
  // ---------------------------------------------------------------------------
  private handleAddSession = (socket: WebSocket, user: UserDTO): void => {
    this.sessions.set(socket, user);
    this.logger.info(`Session added for user ${user.id}`, ["websocket", "session"]);
  };

  private handleRemoveSession = (socket: WebSocket): void => {
    if (this.sessions.has(socket)) {
      this.sessions.delete(socket);
      this.logger.info("Session removed", ["websocket", "session"]);
    }
  };

  private handleNewConnection = (socket: WebSocket): void => {
    this.logger.info("New WebSocket connection", ["websocket", "connection"]);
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
      ["websocket", "incoming"]
    );
  };
}

export default WebSocketManager;
