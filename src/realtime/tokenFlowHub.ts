import { WebSocketServer, WebSocket } from "ws";

export type TokenFlowEventType =
  | "TOKEN_CREATED"
  | "TOKEN_UPDATED"
  | "QUEUE_SNAPSHOT"
  | "TOKEN_DELETED";

export interface TokenFlowEvent {
  type: TokenFlowEventType;
  clinicId: string;
  payload: unknown;
}

class TokenFlowHub {
  private wss: WebSocketServer;

  constructor(port = 3002) {
    this.wss = new WebSocketServer({ port });

    this.wss.on("connection", (ws: WebSocket) => {
      console.log("[TokenFlow] client connected");

      ws.on("close", () => {
        console.log("[TokenFlow] client disconnected");
      });
    });

    console.log(`[TokenFlow] WebSocket listening on ws://localhost:${port}/ws`);
  }

  broadcast(event: TokenFlowEvent) {
    const message = JSON.stringify(event);
    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }
}

let hub: TokenFlowHub | null = null;

function getTokenFlowHub(): TokenFlowHub {
  if (!hub) {
    hub = new TokenFlowHub(3002);
  }
  return hub;
}

export function startTokenFlowHub(): void {
  if (process.env.NODE_ENV === "test") {
    return;
  }
  getTokenFlowHub();
}

export const tokenFlowHub = {
  broadcast(event: TokenFlowEvent): void {
    if (process.env.NODE_ENV === "test") {
      return;
    }
    getTokenFlowHub().broadcast(event);
  },
};
