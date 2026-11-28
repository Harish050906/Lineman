import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import { SEED_ASSETS, SEED_GLOSSARY, SEED_TICKETS, SEED_USERS } from '@linekural/shared';

export function seedDatabase(db: Database.Database): void {
  const userCount = (db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }).cnt;
  if (userCount === 0) {
    const insertUser = db.prepare(
      'INSERT INTO users (id, name, lineman_id, role, section_office, pin) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const tx = db.transaction(() => {
      for (const u of SEED_USERS) {
        insertUser.run(u.id, u.name, u.lineman_id, u.role, u.section_office, u.pin);
      }
    });
    tx();
  }

  const assetCount = (db.prepare('SELECT COUNT(*) as cnt FROM assets').get() as { cnt: number }).cnt;
  if (assetCount === 0) {
    const insertAsset = db.prepare(
      'INSERT INTO assets (id, code, name, asset_type, voltage, section, district, lat, lng, keywords) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const tx = db.transaction(() => {
      for (const a of SEED_ASSETS) {
        insertAsset.run(
          a.id,
          a.code,
          a.name,
          a.asset_type,
          a.voltage,
          a.section,
          a.district,
          a.lat,
          a.lng,
          JSON.stringify(a.keywords)
        );
      }
    });
    tx();
  }

  const ticketCount = (db.prepare('SELECT COUNT(*) as cnt FROM tickets').get() as { cnt: number }).cnt;
  if (ticketCount === 0) {
    const insertTicket = db.prepare(`
      INSERT INTO tickets (
        id, short_id, location, asset_id, equipment, phase, fault_type, status,
        confidence_score, raw_transcript, normalized_transcript, gps_lat, gps_lng, gps_label,
        severity, severity_reason, source, needs_review, duplicate_of,
        eta_minutes, acknowledged_by, acknowledged_at, created_by, created_at, closed_at
      ) VALUES (
        @id, @short_id, @location, @asset_id, @equipment, @phase, @fault_type, @status,
        @confidence_score, @raw_transcript, @normalized_transcript, @gps_lat, @gps_lng, @gps_label,
        @severity, @severity_reason, @source, @needs_review, @duplicate_of,
        @eta_minutes, @acknowledged_by, @acknowledged_at, @created_by, @created_at, @closed_at
      )
    `);
    const insertAudit = db.prepare(
      'INSERT INTO audit_log (entity, entity_id, action, actor, payload, prev_hash, hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );

    const tx = db.transaction(() => {
      let prevHash = 'GENESIS';
      for (const t of SEED_TICKETS) {
        insertTicket.run({
          ...t,
          needs_review: t.needs_review ? 1 : 0,
          eta_minutes: t.eta_minutes ?? null,
          acknowledged_by: t.acknowledged_by ?? null,
          acknowledged_at: t.acknowledged_at ?? null,
        });
        const payload = JSON.stringify({ short_id: t.short_id, status: t.status, severity: t.severity });
        const hash = crypto.createHash('sha256').update(prevHash + payload).digest('hex');
        insertAudit.run('ticket', t.id, 'seed', 'system', payload, prevHash, hash, t.created_at);
        prevHash = hash;
      }
    });
    tx();
  }

  const glossaryCount = (db.prepare('SELECT COUNT(*) as cnt FROM glossary').get() as { cnt: number }).cnt;
  if (glossaryCount === 0) {
    const insertGlossary = db.prepare(
      'INSERT INTO glossary (id, raw_phrase, normalized_phrase, region, added_by, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const tx = db.transaction(() => {
      for (const g of SEED_GLOSSARY) {
        insertGlossary.run(g.id, g.raw_phrase, g.normalized_phrase, g.region, g.added_by, g.status, g.created_at);
      }
    });
    tx();
  }

  const checkinCount = (db.prepare('SELECT COUNT(*) as cnt FROM checkins').get() as { cnt: number }).cnt;
  if (checkinCount === 0) {
    const nowIso = new Date().toISOString();
    db.prepare(
      'INSERT INTO checkins (id, lineman_id, lineman_name, section_office, status, trigger_type, location, gps_lat, gps_lng, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      'chk-seed-01',
      'L-1042',
      'Karthikeyan M.',
      'Anna Nagar West Section (CHN-04)',
      'ok',
      'periodic',
      'Anna Nagar 3rd Street',
      13.0850,
      80.2101,
      'Shift start check-in',
      nowIso
    );
  }
}
