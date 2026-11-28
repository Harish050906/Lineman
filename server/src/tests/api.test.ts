import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { createApp } from '../app.js';
import { createDatabase } from '../db/database.js';
import { seedDatabase } from '../db/seed.js';

describe('LineKural API integration tests', () => {
  let app: ReturnType<typeof createApp>;
  let linemanToken: string;
  let dispatcherToken: string;
  let db: ReturnType<typeof createDatabase>;

  beforeEach(async () => {
    db = createDatabase(':memory:');
    seedDatabase(db);
    app = createApp();

    const linemanLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ user_id: 'L-1042', pin: '1234' });
    linemanToken = linemanLogin.body.token;

    const dispatcherLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ user_id: 'D-201', pin: '1234' });
    dispatcherToken = dispatcherLogin.body.token;
  });

  it('creates a ticket, enforces Unmentioned defaults, and resolves nearest asset', async () => {
    const res = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${linemanToken}`)
      .send({
        location: 'Anna Nagar 3rd Street',
        equipment: '11kV Feeder',
        phase: 'R',
        fault_type: 'Blown fuse',
        confidence_score: 94,
        raw_transcript: 'Anna Nagar 3rd Street 11kV feeder R-phase fuse pochu',
        source: 'voice',
      });

    expect(res.status).toBe(201);
    expect(res.body.ticket.asset_id).toBe('FDR-CHN-11A');
    expect(res.body.ticket.severity).toBe('P2');
    expect(res.body.ticket.short_id).toMatch(/^LK-\d{4}-\d{4}$/);
  });

  it('rejects PTW/Line Clear transcripts with 422 and logs a safety event', async () => {
    const res = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${linemanToken}`)
      .send({
        location: 'Anna Nagar',
        equipment: '11kV Feeder',
        phase: 'Unmentioned',
        fault_type: 'Unmentioned',
        confidence_score: 92,
        raw_transcript: 'Line clear kudunga, earthing pannunga',
        source: 'voice',
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('SAFETY_BLOCK');

    const eventsRes = await request(app)
      .get('/api/v1/safety-events')
      .set('Authorization', `Bearer ${dispatcherToken}`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.items.length).toBeGreaterThanOrEqual(1);
    expect(eventsRes.body.items[0].raw_transcript).toContain('Line clear kudunga');
  });

  it('triggers fuzzy fail-safe safety block when confidence < 50%', async () => {
    const res = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${linemanToken}`)
      .send({
        confidence_score: 41,
        raw_transcript: 'erting podunga feeder-la',
        source: 'voice',
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('SAFETY_BLOCK');
  });

  it('flags duplicate tickets for the same asset within 15 minutes', async () => {
    const first = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${linemanToken}`)
      .send({
        location: 'Adyar LB Road',
        equipment: '11kV Feeder',
        phase: 'Y',
        fault_type: 'Blown fuse',
        confidence_score: 90,
        raw_transcript: 'Adyar LB road 11kV feeder Y-phase fuse pochu',
        source: 'voice',
      });
    expect(first.status).toBe(201);
    expect(first.body.ticket.duplicate_of).toBeNull();

    const second = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${linemanToken}`)
      .send({
        location: 'Adyar LB Road',
        equipment: '11kV Feeder',
        phase: 'Y',
        fault_type: 'Blown fuse',
        confidence_score: 88,
        raw_transcript: 'Adyar LB road feeder Y-phase fuse pochu again',
        source: 'voice',
      });
    expect(second.status).toBe(201);
    expect(second.body.ticket.duplicate_of).toBe(first.body.ticket.short_id);
    expect(second.body.ticket.needs_review).toBe(true);
  });

  it('supports idempotent batch offline sync by UUID', async () => {
    const clientUuid = uuidv4();
    const payload = {
      tickets: [
        {
          id: clientUuid,
          location: 'Tambaram',
          equipment: '11kV Distribution Transformer',
          phase: 'B',
          fault_type: 'Oil leakage',
          confidence_score: 88,
          raw_transcript: 'Tambaram TC-la oil leak B-phase',
          source: 'offline_synced',
        },
      ],
    };

    const res1 = await request(app)
      .post('/api/v1/tickets/batch')
      .set('Authorization', `Bearer ${linemanToken}`)
      .send(payload);
    expect(res1.status).toBe(200);
    expect(res1.body.synced).toHaveLength(1);
    expect(res1.body.synced[0].status).toBe('offline_synced');
    expect(res1.body.synced[0].severity).toBe('P1');

    // Second identical batch call should remain idempotent
    const res2 = await request(app)
      .post('/api/v1/tickets/batch')
      .set('Authorization', `Bearer ${linemanToken}`)
      .send(payload);
    expect(res2.status).toBe(200);
    expect(res2.body.synced[0].id).toBe(clientUuid);
  });

  it('enforces RBAC and maintains a valid SHA-256 audit hash chain', async () => {
    const listRes = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', `Bearer ${dispatcherToken}`);
    const firstId = listRes.body.items[0].id;

    // Lineman cannot acknowledge
    const forbiddenAck = await request(app)
      .post(`/api/v1/tickets/${firstId}/acknowledge`)
      .set('Authorization', `Bearer ${linemanToken}`)
      .send({ eta_minutes: 15 });
    expect(forbiddenAck.status).toBe(403);

    // Dispatcher can acknowledge
    const ackRes = await request(app)
      .post(`/api/v1/tickets/${firstId}/acknowledge`)
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ eta_minutes: 15 });
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.ticket.status).toBe('acknowledged');
    expect(ackRes.body.ticket.eta_minutes).toBe(15);

    // Verify audit chain integrity
    const verifyRes = await request(app)
      .get('/api/v1/audit/verify')
      .set('Authorization', `Bearer ${dispatcherToken}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.valid).toBe(true);

    // Tamper directly with SQLite audit payload and confirm detection
    db.prepare('UPDATE audit_log SET payload = ? WHERE id = 1').run('{"tampered":true}');
    const brokenVerify = await request(app)
      .get('/api/v1/audit/verify')
      .set('Authorization', `Bearer ${dispatcherToken}`);
    expect(brokenVerify.body.valid).toBe(false);
    expect(brokenVerify.body.brokenAtId).toBe(1);
  });

  it('applies approved dynamic glossary entries on server-side ticket creation', async () => {
    const createGloss = await request(app)
      .post('/api/v1/glossary')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({
        raw_phrase: 'transformer vedichiduchu',
        normalized_phrase: 'Distribution transformer fault',
        region: 'Madurai',
      });
    expect(createGloss.status).toBe(201);

    await request(app)
      .patch(`/api/v1/glossary/${createGloss.body.entry.id}`)
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ status: 'approved' });

    const ticketRes = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${linemanToken}`)
      .send({
        location: 'Melur',
        confidence_score: 90,
        raw_transcript: 'Melur 11kV transformer vedichiduchu R-phase',
        source: 'voice',
      });

    expect(ticketRes.status).toBe(201);
    expect(ticketRes.body.ticket.fault_type).toBe('Distribution transformer fault');
    expect(ticketRes.body.ticket.normalized_transcript).toContain('Distribution transformer fault');
  });
});
