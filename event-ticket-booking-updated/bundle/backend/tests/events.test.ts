import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { buildTestApp, createEvent, eventPayload, hoursFromNow, signIn, TestApp } from './helpers';

describe('events', () => {
  let t: TestApp, admin: string, user: string;
  const auth = (tok: string) => ({ Authorization: `Bearer ${tok}` });
  beforeEach(async () => {
    t = buildTestApp();
    admin = await signIn(t, 'admin@example.com', { admin: true });
    user = await signIn(t, 'user@example.com');
  });

  describe('create', () => {
    it('lets an admin create an event', async () => {
      const res = await request(t.app).post('/api/events').set(auth(admin)).send(eventPayload());
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ code: 'EVT-001', name: 'Rock Night', seatsAvailable: 100, price: 25 });
      expect(res.body.id).toBeTypeOf('number');
    });
    it('forbids regular users', async () => {
      const res = await request(t.app).post('/api/events').set(auth(user)).send(eventPayload());
      expect(res.status).toBe(403);
    });
    it('rejects a duplicate event code with a clear error', async () => {
      await createEvent(t, admin);
      const res = await request(t.app).post('/api/events').set(auth(admin)).send(eventPayload({ name: 'Other' }));
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/code .*already exists/i);
    });
    it.each([
      [{ name: '' }, /name/i], [{ code: ' ' }, /code/i], [{ venue: '' }, /venue/i], [{ category: '' }, /category/i],
      [{ date: 'not-a-date' }, /date/i], [{ price: -1 }, /price/i], [{ price: 'free' }, /price/i],
      [{ seats: 1.5 }, /seats/i], [{ seats: -3 }, /seats/i],
    ])('validates the payload %#', async (over, msg) => {
      const res = await request(t.app).post('/api/events').set(auth(admin)).send(eventPayload(over));
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(msg);
    });
  });

  describe('list', () => {
    it('returns only upcoming events, soonest first', async () => {
      await createEvent(t, admin, { code: 'LATE', date: hoursFromNow(72) });
      await createEvent(t, admin, { code: 'SOON', date: hoursFromNow(5) });
      await createEvent(t, admin, { code: 'PAST', date: hoursFromNow(-5) });
      const res = await request(t.app).get('/api/events').set(auth(user));
      expect(res.status).toBe(200);
      expect(res.body.map((e: { code: string }) => e.code)).toEqual(['SOON', 'LATE']);
    });
  });

  describe('search', () => {
    beforeEach(async () => {
      await createEvent(t, admin, { code: 'A', name: 'Jazz Evening', venue: 'Blue Hall', category: 'concert', price: 50, date: hoursFromNow(24) });
      await createEvent(t, admin, { code: 'B', name: 'Dev Summit', venue: 'Expo Center', category: 'conference', price: 200, date: hoursFromNow(96) });
      await createEvent(t, admin, { code: 'C', name: 'Derby Day', venue: 'Blue Stadium', category: 'sports', price: 10, date: hoursFromNow(48) });
    });
    const codes = async (qs: Record<string, string>) =>
      (await request(t.app).get('/api/events/search').query(qs).set(auth(user))).body.map((e: { code: string }) => e.code);

    it('matches name text', async () => expect(await codes({ name: 'jazz' })).toEqual(['A']));
    it('matches venue text', async () => expect(await codes({ venue: 'blue' })).toEqual(['A', 'C']));
    it('filters by category', async () => expect(await codes({ category: 'sports' })).toEqual(['C']));
    it('filters by price range', async () => expect(await codes({ minPrice: '20', maxPrice: '100' })).toEqual(['A']));
    it('filters by date range', async () =>
      expect(await codes({ from: hoursFromNow(30), to: hoursFromNow(100) })).toEqual(['C', 'B']));
    it('combines filters', async () => expect(await codes({ venue: 'blue', maxPrice: '20' })).toEqual(['C']));
    it('returns everything upcoming with no filters', async () => expect(await codes({})).toHaveLength(3));
    it('rejects malformed filters', async () => {
      const res = await request(t.app).get('/api/events/search').query({ minPrice: 'abc' }).set(auth(user));
      expect(res.status).toBe(400);
    });
  });

  describe('update', () => {
    it('lets an admin update details', async () => {
      const { id } = await createEvent(t, admin);
      const res = await request(t.app).put(`/api/events/${id}`).set(auth(admin)).send({ name: 'Renamed', price: 30 });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ name: 'Renamed', price: 30, code: 'EVT-001' });
    });
    it('allows keeping the same code on the same event', async () => {
      const { id } = await createEvent(t, admin);
      const res = await request(t.app).put(`/api/events/${id}`).set(auth(admin)).send({ code: 'EVT-001' });
      expect(res.status).toBe(200);
    });
    it('rejects changing to a code used by another event', async () => {
      await createEvent(t, admin, { code: 'TAKEN' });
      const { id } = await createEvent(t, admin, { code: 'MINE' });
      const res = await request(t.app).put(`/api/events/${id}`).set(auth(admin)).send({ code: 'taken' });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already exists/i);
    });
    it('forbids regular users and 404s on unknown ids', async () => {
      const { id } = await createEvent(t, admin);
      expect((await request(t.app).put(`/api/events/${id}`).set(auth(user)).send({ name: 'x' })).status).toBe(403);
      expect((await request(t.app).put('/api/events/999').set(auth(admin)).send({ name: 'x' })).status).toBe(404);
    });
    it('validates changed fields', async () => {
      const { id } = await createEvent(t, admin);
      expect((await request(t.app).put(`/api/events/${id}`).set(auth(admin)).send({ price: -5 })).status).toBe(400);
    });
  });

  describe('delete', () => {
    it('lets an admin delete an event', async () => {
      const { id } = await createEvent(t, admin);
      expect((await request(t.app).delete(`/api/events/${id}`).set(auth(admin))).status).toBe(204);
      expect((await request(t.app).get('/api/events').set(auth(user))).body).toEqual([]);
    });
    it('forbids regular users and 404s on unknown ids', async () => {
      const { id } = await createEvent(t, admin);
      expect((await request(t.app).delete(`/api/events/${id}`).set(auth(user))).status).toBe(403);
      expect((await request(t.app).delete('/api/events/999').set(auth(admin))).status).toBe(404);
    });
  });
});
