import { describe, it, expect } from 'vitest';
import { openDb } from '../src/db';

const count = (db: ReturnType<typeof openDb>) => (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
const addUser = (db: ReturnType<typeof openDb>, email: string) =>
  db.prepare("INSERT INTO users (name,email,password_hash) VALUES ('n', ?, 'h')").run(email);

describe('db.transaction', () => {
  it('commits when the callback succeeds', () => {
    const db = openDb(':memory:');
    db.transaction(() => { addUser(db, 'a@x.com'); })();
    expect(count(db)).toBe(1);
  });
  it('rolls everything back when the callback throws, and rethrows', () => {
    const db = openDb(':memory:');
    expect(() => db.transaction(() => { addUser(db, 'a@x.com'); throw new Error('boom'); })()).toThrow('boom');
    expect(count(db)).toBe(0);
  });
  it('joins an outer transaction instead of opening a second one', () => {
    const db = openDb(':memory:');
    const inner = db.transaction(() => { addUser(db, 'inner@x.com'); });
    expect(() => db.transaction(() => { inner(); throw new Error('outer fails'); })()).toThrow('outer fails');
    expect(count(db)).toBe(0); // the inner write was rolled back with the outer one
  });
  it('is usable again after a failure', () => {
    const db = openDb(':memory:');
    expect(() => db.transaction(() => { throw new Error('x'); })()).toThrow();
    db.transaction(() => { addUser(db, 'b@x.com'); })();
    expect(count(db)).toBe(1);
  });
});
