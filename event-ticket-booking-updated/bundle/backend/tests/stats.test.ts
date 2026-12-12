import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { buildTestApp, createEvent, hoursFromNow, signIn, TestApp } from './helpers';

const auth = (tok: string) => ({ Authorization: `Bearer ${tok}` });

describe('GET /api/admin/stats', () => {
  let t: TestApp, admin: string, user: string;
  beforeEach(async () => {
    t = buildTestApp();
    admin = await signIn(t, 'admin@example.com', { admin: true });
    user = await signIn(t, 'user@example.com');
  });
  const book = (id: number, tickets: number) =>
    request(t.app).post(`/api/events/${id}/book`).set(auth(user)).send({ tickets });

  it('is admin only', async () => {
    expect((await request(t.app).get('/api/admin/stats')).status).toBe(401);
    expect((await request(t.app).get('/api/admin/stats').set(auth(user))).status).toBe(403);
  });

  it('is all zeros for an empty system', async () => {
    const res = await request(t.app).get('/api/admin/stats').set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      events: { total: 0, upcoming: 0 }, bookings: { confirmed: 0, cancelled: 0 },
      ticketsSold: 0, revenue: 0, topEvents: [],
    });
  });

  it('counts confirmed sales, ignores cancelled ones and ranks events by revenue', async () => {
    const cheap = await createEvent(t, admin, { code: 'CHEAP', name: 'Cheap', price: 10 });
    const pricey = await createEvent(t, admin, { code: 'PRICEY', name: 'Pricey', price: 50 });
    await createEvent(t, admin, { code: 'PAST', name: 'Past', date: hoursFromNow(-5) });
    await book(cheap.id, 3);                                   // 30
    const b = await book(pricey.id, 2);                        // 100
    const gone = await book(pricey.id, 4);                     // 200, then cancelled
    await request(t.app).post(`/api/bookings/${gone.body.id}/cancel`).set(auth(user));
    expect(b.status).toBe(201);

    const { body } = await request(t.app).get('/api/admin/stats').set(auth(admin));
    expect(body.events).toEqual({ total: 3, upcoming: 2 });
    expect(body.bookings).toEqual({ confirmed: 2, cancelled: 1 });
    expect(body.ticketsSold).toBe(5);
    expect(body.revenue).toBe(130);
    expect(body.topEvents).toEqual([
      { id: pricey.id, code: 'PRICEY', name: 'Pricey', ticketsSold: 2, revenue: 100 },
      { id: cheap.id, code: 'CHEAP', name: 'Cheap', ticketsSold: 3, revenue: 30 },
    ]);
  });

  it('lists at most five top events', async () => {
    for (let i = 1; i <= 7; i++) {
      const e = await createEvent(t, admin, { code: `E${i}`, name: `E${i}`, price: i });
      await book(e.id, 1);
    }
    const { body } = await request(t.app).get('/api/admin/stats').set(auth(admin));
    expect(body.topEvents).toHaveLength(5);
    expect(body.topEvents[0].code).toBe('E7');
  });
});
