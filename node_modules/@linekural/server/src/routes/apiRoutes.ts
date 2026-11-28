import { Router } from 'express';
import { loginController, meController } from '../controllers/authController.js';
import {
  acknowledgeTicketController,
  batchCreateTicketsController,
  closeTicketController,
  createTicketController,
  exportTicketController,
  getKpisController,
  getTicketAuditController,
  getTicketController,
  listTicketsController,
  mergeTicketController,
  updateTicketController,
} from '../controllers/ticketsController.js';
import {
  createCheckInController,
  createGlossaryController,
  createMissedCheckInController,
  createSafetyEventController,
  createSosController,
  getCrewStatusController,
  listAssetsController,
  listGlossaryController,
  listSafetyEventsController,
  resolveAssetController,
  sseEventsController,
  updateGlossaryController,
  verifyAuditController,
} from '../controllers/operationsController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'linekural-api', timestamp: new Date().toISOString() });
});

// Auth
apiRouter.post('/auth/login', loginController);
apiRouter.get('/auth/me', requireAuth, meController);

// SSE stream
apiRouter.get('/events', requireAuth, sseEventsController);

// Tickets
apiRouter.post('/tickets', requireAuth, createTicketController);
apiRouter.post('/tickets/batch', requireAuth, batchCreateTicketsController);
apiRouter.get('/tickets', requireAuth, listTicketsController);
apiRouter.get('/tickets/:id', requireAuth, getTicketController);
apiRouter.patch('/tickets/:id', requireAuth, requireRole(['dispatcher', 'admin']), updateTicketController);
apiRouter.post('/tickets/:id/acknowledge', requireAuth, requireRole(['dispatcher', 'admin']), acknowledgeTicketController);
apiRouter.post('/tickets/:id/close', requireAuth, closeTicketController);
apiRouter.post('/tickets/:id/merge', requireAuth, requireRole(['dispatcher', 'admin']), mergeTicketController);
apiRouter.get('/tickets/:id/audit', requireAuth, getTicketAuditController);
apiRouter.get('/tickets/:id/export', requireAuth, exportTicketController);

// Safety events
apiRouter.post('/safety-events', requireAuth, createSafetyEventController);
apiRouter.get('/safety-events', requireAuth, listSafetyEventsController);

// Lone-worker check-ins & SOS
apiRouter.post('/checkins', requireAuth, createCheckInController);
apiRouter.post('/checkins/missed', requireAuth, createMissedCheckInController);
apiRouter.post('/sos', requireAuth, createSosController);
apiRouter.get('/crew-status', requireAuth, getCrewStatusController);

// Assets
apiRouter.get('/assets', requireAuth, listAssetsController);
apiRouter.get('/assets/resolve', requireAuth, resolveAssetController);

// Dialect glossary
apiRouter.get('/glossary', requireAuth, listGlossaryController);
apiRouter.post('/glossary', requireAuth, createGlossaryController);
apiRouter.patch('/glossary/:id', requireAuth, requireRole(['dispatcher', 'admin']), updateGlossaryController);

// KPIs & Audit verification
apiRouter.get('/kpis', requireAuth, getKpisController);
apiRouter.get('/audit/verify', requireAuth, verifyAuditController);
