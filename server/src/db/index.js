import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, existsSync } from 'fs';

const __dir = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dir, '..', '..', 'data');
if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });

const dbPath = process.env.DB_PATH ?? join(dataDir, 'game.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.exec(readFileSync(join(__dir, 'schema.sql'), 'utf8'));

import { runMigrations } from './migrate.js';
runMigrations(db);

export function getDb() {
  return db;
}

export function nowIso() {
  return new Date().toISOString();
}
