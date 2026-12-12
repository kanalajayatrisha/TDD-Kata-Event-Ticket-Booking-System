import { DatabaseSync } from 'node:sqlite';

/**
 * Thin adapter over Node's built-in SQLite (no native compile step needed).
 * It exposes only what the services use: prepare(), exec() and transaction().
 */
export interface Statement {
  run(...args: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...args: unknown[]): unknown;
  all(...args: unknown[]): unknown[];
}
export interface Db {
  prepare(sql: string): Statement;
  exec(sql: string): void;
  transaction<T>(fn: () => T): () => T;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin'))
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  venue TEXT NOT NULL,
  category TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  seats_available INTEGER NOT NULL CHECK (seats_available >= 0)
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  tickets INTEGER NOT NULL CHECK (tickets >= 1),
  unit_price REAL NOT NULL,
  total_price REAL NOT NULL,
  booked_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled'))
);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
`;

/** Opens (and migrates) a SQLite database. Pass a file path for persistence. */
export function openDb(path: string): Db {
  const raw = new DatabaseSync(path);
  raw.exec('PRAGMA foreign_keys = ON;');
  raw.exec(SCHEMA);
  let depth = 0;
  return {
    prepare: (sql) => raw.prepare(sql) as unknown as Statement,
    exec: (sql) => raw.exec(sql),
    transaction: <T>(fn: () => T) => () => {
      if (depth > 0) return fn();
      raw.exec('BEGIN');
      depth++;
      try { const out = fn(); raw.exec('COMMIT'); return out; }
      catch (e) { raw.exec('ROLLBACK'); throw e; }
      finally { depth--; }
    },
  };
}
