import type { Request, Response } from 'express';
import {
  CreateCheckInInputSchema,
  CreateGlossaryInputSchema,
  CreateSafetyEventInputSchema,
  UpdateGlossaryInputSchema,
} from '@linekural/shared';
import { getDb } from '../db/database.js';
import { listAssets, resolveAsset } from '../services/assetService.js';
import { verifyAuditChain } from '../services/auditService.js';
import { getCrewStatus, recordCheckIn } from '../services/checkinService.js';
import { createGlossaryEntry, listGlossary, updateGlossaryStatus } from '../services/glossaryService.js';
import { listSafetyEvents, recordSafetyEvent } from '../services/safetyService.js';
import { addSseClient } from '../lib/sse.js';

export function createSafetyEventController(req: Request, res: Response): void {
  const input = CreateSafetyEventInputSchema.parse(req.body);
  const event = recordSafetyEvent(getDb(), {
    ...input,
    lineman_id: req.user!.lineman_id,
    section_office: req.user!.section_office,
  });
  res.status(201).json({ safety_event: event });
}

export function listSafetyEventsController(_req: Request, res: Response): void {
  res.json({ items: listSafetyEvents(getDb()) });
}

export function createCheckInController(req: Request, res: Response): void {
  const input = CreateCheckInInputSchema.parse(req.body ?? {});
  const checkin = recordCheckIn(getDb(), {
    lineman_id: req.user!.lineman_id,
    lineman_name: req.user!.name,
    section_office: req.user!.section_office,
    status: 'ok',
    trigger_type: input.trigger_type || 'periodic',
    location: input.location,
    gps_lat: input.gps_lat,
    gps_lng: input.gps_lng,
    notes: input.notes,
  });
  res.status(201).json({ checkin });
}

export function createMissedCheckInController(req: Request, res: Response): void {
  const input = CreateCheckInInputSchema.parse(req.body ?? {});
  const checkin = recordCheckIn(getDb(), {
    lineman_id: req.user!.lineman_id,
    lineman_name: req.user!.name,
    section_office: req.user!.section_office,
    status: 'missed',
    trigger_type: 'missed_timeout',
    location: input.location,
    gps_lat: input.gps_lat,
    gps_lng: input.gps_lng,
    notes: input.notes || 'No response within 60 seconds of check-in prompt',
  });
  res.status(201).json({ checkin });
}

export function createSosController(req: Request, res: Response): void {
  const input = CreateCheckInInputSchema.parse(req.body ?? {});
  const checkin = recordCheckIn(getDb(), {
    lineman_id: req.user!.lineman_id,
    lineman_name: req.user!.name,
    section_office: req.user!.section_office,
    status: 'sos',
    trigger_type: input.trigger_type === 'fall_detected' ? 'fall_detected' : 'manual_sos',
    location: input.location,
    gps_lat: input.gps_lat,
    gps_lng: input.gps_lng,
    notes:
      input.notes ||
      (input.trigger_type === 'fall_detected' ? 'Simulated fall detection alert' : 'Manual SOS triggered by lineman'),
  });
  res.status(201).json({ checkin });
}

export function getCrewStatusController(_req: Request, res: Response): void {
  res.json(getCrewStatus(getDb()));
}

export function listAssetsController(_req: Request, res: Response): void {
  res.json({ items: listAssets(getDb()) });
}

export function resolveAssetController(req: Request, res: Response): void {
  const lat = typeof req.query.lat === 'string' && req.query.lat !== '' ? Number(req.query.lat) : undefined;
  const lng = typeof req.query.lng === 'string' && req.query.lng !== '' ? Number(req.query.lng) : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  res.json(resolveAsset(getDb(), { lat, lng, q }));
}

export function listGlossaryController(req: Request, res: Response): void {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  res.json({ items: listGlossary(getDb(), status) });
}

export function createGlossaryController(req: Request, res: Response): void {
  const input = CreateGlossaryInputSchema.parse(req.body);
  const entry = createGlossaryEntry(getDb(), {
    ...input,
    added_by: req.user!.lineman_id,
  });
  res.status(201).json({ entry });
}

export function updateGlossaryController(req: Request, res: Response): void {
  const input = UpdateGlossaryInputSchema.parse(req.body);
  const entry = updateGlossaryStatus(getDb(), String(req.params.id), input.status, req.user!.lineman_id);
  res.json({ entry });
}

export function verifyAuditController(_req: Request, res: Response): void {
  res.json(verifyAuditChain(getDb()));
}

export function sseEventsController(req: Request, res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ user: req.user?.lineman_id })}\n\n`);
  addSseClient(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25_000);

  req.on('close', () => clearInterval(heartbeat));
}
