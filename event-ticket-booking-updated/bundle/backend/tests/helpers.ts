import request from 'supertest';
import { openDb } from '../src/db';
import { createApp } from '../src/app';

/** A clock tests can move around to exercise "past event" rules. */
export const T0 = new Date('2026-12-11T10:00:00.000Z');
export const hoursFromNow = (h: number) => new Date(T0.getTime() + h * 3600_000).toISOString();

export function buildTestApp() {
  const db = openDb(':memory:');
  const clock = { now: new Date(T0) };
  const app = createApp({ db, now: () => new Date(clock.now), jwtSecret: 'test-secret' });
  return { app, db, clock };
}
export type TestApp = ReturnType<typeof buildTestApp>;

/** Registers a user via the API, optionally promotes them to admin, and returns a bearer token. */
export async function signIn(t: TestApp, email: string, opts: { admin?: boolean } = {}) {
  const password = 'Passw0rd!';
  await request(t.app).post('/api/auth/register').send({ name: email.split('@')[0], email, password });
  if (opts.admin) t.db.prepare("UPDATE users SET role='admin' WHERE email=?").run(email);
  const res = await request(t.app).post('/api/auth/login').send({ email, password });
  return res.body.token as string;
}

export const eventPayload = (over: Record<string, unknown> = {}) => ({
  code: 'EVT-001', name: 'Rock Night', venue: 'City Arena', category: 'concert',
  date: hoursFromNow(48), price: 25, seats: 100, ...over,
});

export async function createEvent(t: TestApp, adminToken: string, over: Record<string, unknown> = {}) {
  const res = await request(t.app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(eventPayload(over));
  return res.body as { id: number };
}
