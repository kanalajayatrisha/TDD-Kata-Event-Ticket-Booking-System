import { describe, it, expect } from 'vitest';
import { openDb } from '../src/db';
import { ensureAdmin, seedDemoEvents } from '../src/bootstrap';

describe('bootstrap', () => {
  it('creates an admin once and is idempotent', () => {
    const db = openDb(':memory:');
    ensureAdmin(db, 'boss@example.com', 'Passw0rd!');
    ensureAdmin(db, 'boss@example.com', 'Passw0rd!');
    const rows = db.prepare('SELECT role FROM users').all();
    expect(rows).toEqual([{ role: 'admin' }]);
  });
  it('seeds demo events only into an empty table', () => {
    const db = openDb(':memory:');
    seedDemoEvents(db, new Date('2026-12-11T00:00:00Z'));
    const n = () => (db.prepare('SELECT COUNT(*) AS n FROM events').get() as { n: number }).n;
    const first = n();
    expect(first).toBeGreaterThan(5);
    seedDemoEvents(db, new Date());
    expect(n()).toBe(first);
  });
});
