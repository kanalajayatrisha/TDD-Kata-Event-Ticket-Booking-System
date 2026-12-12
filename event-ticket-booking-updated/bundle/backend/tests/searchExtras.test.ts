import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { buildTestApp, createEvent, hoursFromNow, signIn, TestApp } from './helpers';

const auth = (tok: string) => ({ Authorization: `Bearer ${tok}` });

describe('search sorting', () => {
  let t: TestApp, user: string;
  beforeEach(async () => {
    t = buildTestApp();
    const admin = await signIn(t, 'admin@example.com', { admin: true });
    user = await signIn(t, 'user@example.com');
    await createEvent(t, admin, { code: 'A', name: 'Banana Bash', price: 30, date: hoursFromNow(72) });
    await createEvent(t, admin, { code: 'B', name: 'Apple Affair', price: 10, date: hoursFromNow(24) });
    await createEvent(t, admin, { code: 'C', name: 'Cherry Carnival', price: 20, date: hoursFromNow(48) });
  });
  const names = async (qs: string) =>
    (await request(t.app).get(`/api/events/search?${qs}`).set(auth(user))).body.map((e: { name: string }) => e.name);

  it('defaults to soonest first', async () => {
    expect(await names('')).toEqual(['Apple Affair', 'Cherry Carnival', 'Banana Bash']);
  });
  it('sorts by price ascending and descending', async () => {
    expect(await names('sort=price')).toEqual(['Apple Affair', 'Cherry Carnival', 'Banana Bash']);
    expect(await names('sort=price&order=desc')).toEqual(['Banana Bash', 'Cherry Carnival', 'Apple Affair']);
  });
  it('sorts by name', async () => {
    expect(await names('sort=name')).toEqual(['Apple Affair', 'Banana Bash', 'Cherry Carnival']);
  });
  it('sorts by date descending', async () => {
    expect(await names('sort=date&order=desc')).toEqual(['Banana Bash', 'Cherry Carnival', 'Apple Affair']);
  });
  it.each([['sort=colour'], ['order=sideways']])('rejects an invalid sort option (%s)', async (qs) => {
    const res = await request(t.app).get(`/api/events/search?${qs}`).set(auth(user));
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/sort|order/i);
  });
});

describe('includePast (admin only)', () => {
  let t: TestApp, admin: string, user: string;
  beforeEach(async () => {
    t = buildTestApp();
    admin = await signIn(t, 'admin@example.com', { admin: true });
    user = await signIn(t, 'user@example.com');
    await createEvent(t, admin, { code: 'OLD', name: 'Old Show', date: hoursFromNow(-24) });
    await createEvent(t, admin, { code: 'NEW', name: 'New Show', date: hoursFromNow(24) });
  });

  it('lets an admin list past events too, so they can be cleaned up', async () => {
    const res = await request(t.app).get('/api/events/search?includePast=true').set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body.map((e: { code: string }) => e.code)).toEqual(['OLD', 'NEW']);
  });
  it('hides past events from admins unless asked', async () => {
    const res = await request(t.app).get('/api/events/search').set(auth(admin));
    expect(res.body.map((e: { code: string }) => e.code)).toEqual(['NEW']);
  });
  it('forbids regular users from asking for past events', async () => {
    const res = await request(t.app).get('/api/events/search?includePast=true').set(auth(user));
    expect(res.status).toBe(403);
  });
});
