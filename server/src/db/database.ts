import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../lib/env.js';

let dbInstance: Database.Database | null = null;

export function createDatabase(dbPath: string = env.DB_PATH): Database.Database {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  runMigrations(db);
  dbInstance = db;
  return db;
}

export function getDb(): Database.Database {
  if (!dbInstance) {
    return createDatabase();
  }
  return dbInstance;
}

export function setDbForTest(db: Database.Database): void {
  dbInstance = db;
}

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      lineman_id TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK(role IN ('lineman', 'dispatcher', 'admin')),
      section_office TEXT NOT NULL,
      pin TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      asset_type TEXT NOT NULL CHECK(asset_type IN ('DT', 'Feeder')),
      voltage TEXT NOT NULL CHECK(voltage IN ('LT', '11kV', 'HT')),
      section TEXT NOT NULL,
      district TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      keywords TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY,
      short_id TEXT NOT NULL UNIQUE,
      location TEXT NOT NULL,
      asset_id TEXT,
      equipment TEXT NOT NULL,
      phase TEXT NOT NULL CHECK(phase IN ('R', 'Y', 'B', 'Unmentioned')),
      fault_type TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'acknowledged', 'needs_review', 'queued', 'offline_synced', 'closed')),
      confidence_score REAL NOT NULL,
      raw_transcript TEXT NOT NULL,
      normalized_transcript TEXT NOT NULL,
      gps_lat REAL,
      gps_lng REAL,
      gps_label TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('P1', 'P2', 'P3')),
      severity_reason TEXT NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('voice', 'offline_synced', 'text')),
      needs_review INTEGER NOT NULL DEFAULT 0,
      duplicate_of TEXT,
      eta_minutes INTEGER,
      acknowledged_by TEXT,
      acknowledged_at TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      closed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tickets_asset_id ON tickets(asset_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);

    CREATE TABLE IF NOT EXISTS safety_events (
      id TEXT PRIMARY KEY,
      raw_transcript TEXT NOT NULL,
      matched_keyword TEXT NOT NULL,
      match_type TEXT NOT NULL CHECK(match_type IN ('exact', 'fuzzy')),
      confidence_score REAL NOT NULL,
      lineman_id TEXT NOT NULL,
      section_office TEXT NOT NULL,
      gps_lat REAL,
      gps_lng REAL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS checkins (
      id TEXT PRIMARY KEY,
      lineman_id TEXT NOT NULL,
      lineman_name TEXT NOT NULL,
      section_office TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('ok', 'due', 'missed', 'sos')),
      trigger_type TEXT NOT NULL CHECK(trigger_type IN ('periodic', 'manual_sos', 'fall_detected', 'missed_timeout')),
      location TEXT NOT NULL,
      gps_lat REAL,
      gps_lng REAL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS glossary (
      id TEXT PRIMARY KEY,
      raw_phrase TEXT NOT NULL,
      normalized_phrase TEXT NOT NULL,
      region TEXT NOT NULL,
      added_by TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'rejected')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      actor TEXT NOT NULL,
      payload TEXT NOT NULL,
      prev_hash TEXT NOT NULL,
      hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}
