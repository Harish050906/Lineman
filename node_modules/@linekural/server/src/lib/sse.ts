import type { Response } from 'express';

export type SseEventType =
  | 'ticket.created'
  | 'ticket.updated'
  | 'safety.event'
  | 'checkin.missed'
  | 'checkin.updated';

const clients = new Set<Response>();

export function addSseClient(res: Response): void {
  clients.add(res);
  res.on('close', () => {
    clients.delete(res);
  });
}

export function broadcastSse(event: SseEventType, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of clients) {
    try {
      client.write(payload);
    } catch {
      clients.delete(client);
    }
  }
}
