import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncT } from 'node:sqlite';

// Loaded via require so bundlers keep the `node:` prefix of this builtin.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

let db: DatabaseSyncT | null = null;

/** Node's built-in SQLite in /tmp (writable on Vercel). Each visitor workspace is seeded on first use. */
export function getDb(): DatabaseSyncT {
  if (db) return db;
  db = new DatabaseSync(process.env.SQLITE_FILE || '/tmp/minutely.db');
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS workspaces (ws TEXT PRIMARY KEY, team TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS members (id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, email TEXT NOT NULL,
      rate REAL NOT NULL, budget_h REAL NOT NULL, color TEXT NOT NULL, is_me INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS members_ws ON members(ws);
    CREATE TABLE IF NOT EXISTS series (id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL, minutes INTEGER NOT NULL,
      cadence TEXT NOT NULL, weekday INTEGER NOT NULL, time TEXT NOT NULL, start_date TEXT NOT NULL, organizer INTEGER NOT NULL, attendees TEXT NOT NULL,
      guests INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, source TEXT NOT NULL DEFAULT 'seed');
    CREATE INDEX IF NOT EXISTS series_ws ON series(ws);
    CREATE TABLE IF NOT EXISTS changes (id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL, series_id INTEGER NOT NULL, action TEXT NOT NULL, label TEXT NOT NULL,
      before_json TEXT NOT NULL, hours_year REAL NOT NULL, dollars_year REAL NOT NULL, created_at TEXT NOT NULL, undone INTEGER NOT NULL DEFAULT 0);
  `);
  return db;
}
