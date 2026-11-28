import type { Response } from 'express';
export type SseEventType = 'ticket.created' | 'ticket.updated' | 'safety.event' | 'checkin.missed' | 'checkin.updated';
export declare function addSseClient(res: Response): void;
export declare function broadcastSse(event: SseEventType, data: unknown): void;
