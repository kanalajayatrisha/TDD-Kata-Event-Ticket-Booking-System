import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { buildTestApp, TestApp } from './helpers';

describe('auth', () => {
  let t: TestApp;
  beforeEach(() => { t = buildTestApp(); });
  const user = { name: 'Asha', email: 'asha@example.com', password: 'Passw0rd!' };

  it('registers a user without exposing the password hash', async () => {
    const res = await request(t.app).post('/api/auth/register').send(user);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Asha', email: 'asha@example.com', role: 'user' });
    expect(res.body.password_hash).toBeUndefined();
  });

  it('always registers new users with the user role, ignoring a requested role', async () => {
    const res = await request(t.app).post('/api/auth/register').send({ ...user, role: 'admin' });
    expect(res.body.role).toBe('user');
  });

  it('rejects duplicate emails (case-insensitive)', async () => {
    await request(t.app).post('/api/auth/register').send(user);
    const res = await request(t.app).post('/api/auth/register').send({ ...user, email: 'ASHA@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already registered/i);
  });

  it.each([
    [{ ...user, email: 'nope' }, /email/i],
    [{ ...user, password: 'short' }, /password/i],
    [{ ...user, name: '' }, /name/i],
  ])('rejects invalid registration %#', async (body, msg) => {
    const res = await request(t.app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(msg);
  });

  it('logs in and returns a JWT plus the user', async () => {
    await request(t.app).post('/api/auth/register').send(user);
    const res = await request(t.app).post('/api/auth/login').send({ email: user.email, password: user.password });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe(user.email);
  });

  it('rejects a wrong password and unknown email with the same message', async () => {
    await request(t.app).post('/api/auth/register').send(user);
    const bad = await request(t.app).post('/api/auth/login').send({ email: user.email, password: 'wrong-pass' });
    const unknown = await request(t.app).post('/api/auth/login').send({ email: 'x@y.com', password: 'wrong-pass' });
    expect(bad.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(bad.body.error).toBe(unknown.body.error);
  });

  it('protects routes: missing or malformed token gets 401', async () => {
    expect((await request(t.app).get('/api/events')).status).toBe(401);
    expect((await request(t.app).get('/api/events').set('Authorization', 'Bearer garbage')).status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the logged-in user so the SPA can validate a stored session', async () => {
    const t = buildTestApp();
    await request(t.app).post('/api/auth/register').send({ name: 'Asha', email: 'asha@example.com', password: 'Passw0rd!' });
    const { body } = await request(t.app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'Passw0rd!' });
    const res = await request(t.app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Asha', email: 'asha@example.com', role: 'user' });
    expect(res.body.password_hash).toBeUndefined();
  });
  it('rejects a missing or invalid token', async () => {
    const t = buildTestApp();
    expect((await request(t.app).get('/api/auth/me')).status).toBe(401);
    expect((await request(t.app).get('/api/auth/me').set('Authorization', 'Bearer junk')).status).toBe(401);
  });
});
