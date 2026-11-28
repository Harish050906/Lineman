import type { Request, Response } from 'express';
import {
  AcknowledgeTicketInputSchema,
  BatchCreateTicketsSchema,
  CreateTicketInputSchema,
  UpdateTicketInputSchema,
} from '@linekural/shared';
import { getDb } from '../db/database.js';
import {
  acknowledgeTicket,
  closeTicket,
  createTicket,
  exportTicketFsmapp,
  getKpis,
  getTicketAudit,
  getTicketByIdOrShortId,
  listTickets,
  mergeDuplicateTicket,
  updateTicket,
} from '../services/ticketService.js';
import { AppError } from '../middleware/errorHandler.js';

export function createTicketController(req: Request, res: Response): void {
  const input = CreateTicketInputSchema.parse(req.body);
  const { ticket, created } = createTicket(getDb(), input, req.user!);
  res.status(created ? 201 : 200).json({ ticket });
}

export function batchCreateTicketsController(req: Request, res: Response): void {
  const { tickets } = BatchCreateTicketsSchema.parse(req.body);
  const db = getDb();
  const synced: unknown[] = [];
  const rejected: Array<{ id?: string; error: string }> = [];

  for (const item of tickets) {
    try {
      const { ticket } = createTicket(db, item, req.user!, { isBatchSync: true });
      synced.push(ticket);
    } catch (err) {
      rejected.push({
        id: item.id,
        error: err instanceof Error ? err.message : 'Rejected',
      });
    }
  }

  res.status(200).json({ synced, rejected });
}

export function listTicketsController(req: Request, res: Response): void {
  const result = listTickets(getDb(), req.user!, {
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
    source: typeof req.query.source === 'string' ? req.query.source : undefined,
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
    page: typeof req.query.page === 'string' ? Number(req.query.page) : undefined,
    limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
  });
  res.json(result);
}

export function getTicketController(req: Request, res: Response): void {
  const ticket = getTicketByIdOrShortId(getDb(), String(req.params.id));
  if (!ticket) throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  if (req.user!.role === 'lineman' && ticket.created_by !== req.user!.lineman_id) {
    throw new AppError(403, 'FORBIDDEN', 'Lineman cannot view tickets created by other crews.');
  }
  res.json({ ticket });
}

export function updateTicketController(req: Request, res: Response): void {
  const input = UpdateTicketInputSchema.parse(req.body);
  const ticket = updateTicket(getDb(), String(req.params.id), input, req.user!);
  res.json({ ticket });
}

export function acknowledgeTicketController(req: Request, res: Response): void {
  const input = AcknowledgeTicketInputSchema.parse(req.body ?? {});
  const ticket = acknowledgeTicket(getDb(), String(req.params.id), input.eta_minutes, req.user!);
  res.json({ ticket });
}

export function closeTicketController(req: Request, res: Response): void {
  const ticket = closeTicket(getDb(), String(req.params.id), req.user!);
  res.json({ ticket });
}

export function mergeTicketController(req: Request, res: Response): void {
  const ticket = mergeDuplicateTicket(getDb(), String(req.params.id), req.user!);
  res.json({ ticket });
}

export function getTicketAuditController(req: Request, res: Response): void {
  const audit = getTicketAudit(getDb(), String(req.params.id));
  res.json(audit);
}

export function exportTicketController(req: Request, res: Response): void {
  const data = exportTicketFsmapp(getDb(), String(req.params.id));
  res.json(data);
}

export function getKpisController(req: Request, res: Response): void {
  const kpis = getKpis(getDb(), req.user!);
  res.json(kpis);
}
