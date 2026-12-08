// src/realtime/realtime.ts
import { WebSocketServer, WebSocket } from 'ws';

declare module 'ws' {
  interface WebSocket {
    clinicId?: string;
  }
}

let wss: WebSocketServer | null = null;

export function initRealtime(server: any): void {
  wss = new WebSocketServer({
    server,
    path: '/realtime',
  });

  wss.on('connection', (socket: WebSocket) => {
    socket.on('message', (raw: Buffer) => {
      let msg: any;

      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      // SUBSCRIBE message
      if (msg.type === 'SUBSCRIBE') {
        socket.clinicId = msg.clinicId;
      }

      // Heartbeat
      if (msg.type === 'PING') {
        socket.send(JSON.stringify({ type: 'PONG' }));
      }
    });
  });
}

export function publishToClinic(clinicId: string, event: any): void {
  if (!wss) return;

  const data = JSON.stringify(event);

  wss.clients.forEach((client: WebSocket) => {
    if (
      client.readyState === WebSocket.OPEN &&
      client.clinicId === clinicId
    ) {
      client.send(data);
    }
  });
}
