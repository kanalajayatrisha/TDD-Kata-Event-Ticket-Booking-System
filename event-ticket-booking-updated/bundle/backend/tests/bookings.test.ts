import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { buildTestApp, createEvent, hoursFromNow, signIn, TestApp } from './helpers';

describe('bookings', () => {
  let t: TestApp, admin: string, user: string, other: string, eventId: number;
  const auth = (tok: string) => ({ Authorization: `Bearer ${tok}` });
  const book = (tok: string, id: number, body: unknown) =>
    request(t.app).post(`/api/events/${id}/book`).set(auth(tok)).send(body as object);
  // Read straight from the DB so started (hidden) events can still be checked.
  const seats = async (id = eventId) =>
    (t.db.prepare('SELECT seats_available AS n FROM events WHERE id = ?').get(id) as { n: number }).n;

  beforeEach(async () => {
    t = buildTestApp();
    admin = await signIn(t, 'admin@example.com', { admin: true });
    user = await signIn(t, 'user@example.com');
    other = await signIn(t, 'other@example.com');
    eventId = (await createEvent(t, admin, { price: 25, seats: 10 })).id;
  });

  describe('booking tickets', () => {
    it('creates a confirmed booking with the total price and reduces seats', async () => {
      const res = await book(user, eventId, { tickets: 3 });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ eventId, tickets: 3, unitPrice: 25, totalPrice: 75, status: 'confirmed' });
      expect(res.body.bookedAt).toBe(t.clock.now.toISOString());
      expect(await seats()).toBe(7);
    });
    it('lets someone book exactly the remaining seats', async () => {
      expect((await book(user, eventId, { tickets: 10 })).status).toBe(201);
      expect(await seats()).toBe(0);
    });
    it.each([[0], [-2], [1.5], ['2'], [null], [undefined]])('rejects invalid ticket count %s and keeps seats unchanged', async (n) => {
      const res = await book(user, eventId, { tickets: n });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/whole number of at least 1/i);
      expect(await seats()).toBe(10);
    });
    it('rejects more tickets than seats available with a clear error', async () => {
      const res = await book(user, eventId, { tickets: 11 });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/only 10 seats/i);
      expect(await seats()).toBe(10);
    });
    it('rejects booking a sold-out event', async () => {
      await book(user, eventId, { tickets: 10 });
      const res = await book(other, eventId, { tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/sold out/i);
    });
    it('rejects an event that has already started', async () => {
      t.clock.now = new Date(hoursFromNow(49));
      const res = await book(user, eventId, { tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already started/i);
    });
    it('uses the price at time of booking even if the price changes later', async () => {
      await book(user, eventId, { tickets: 2 });
      await request(t.app).put(`/api/events/${eventId}`).set(auth(admin)).send({ price: 99 });
      const mine = await request(t.app).get('/api/bookings/me').set(auth(user));
      expect(mine.body[0]).toMatchObject({ unitPrice: 25, totalPrice: 50 });
    });
    it('avoids floating point drift in totals', async () => {
      const { id } = await createEvent(t, admin, { code: 'P', price: 0.1, seats: 10 });
      expect((await book(user, id, { tickets: 3 })).body.totalPrice).toBe(0.3);
    });
    it('404s for an unknown event and 401s without a token', async () => {
      expect((await book(user, 999, { tickets: 1 })).status).toBe(404);
      expect((await request(t.app).post(`/api/events/${eventId}/book`).send({ tickets: 1 })).status).toBe(401);
    });
  });

  describe('adding seats', () => {
    const add = (tok: string, body: unknown) => request(t.app).post(`/api/events/${eventId}/add-seats`).set(auth(tok)).send(body as object);
    it('lets an admin add seats', async () => {
      const res = await add(admin, { seats: 50 });
      expect(res.status).toBe(200);
      expect(res.body.seatsAvailable).toBe(60);
    });
    it('forbids regular users', async () => expect((await add(user, { seats: 5 })).status).toBe(403));
    it.each([[0], [-1], [2.5], ['5']])('rejects invalid seat count %s', async (n) => {
      expect((await add(admin, { seats: n })).status).toBe(400);
      expect(await seats()).toBe(10);
    });
    it('404s for an unknown event', async () => {
      expect((await request(t.app).post('/api/events/999/add-seats').set(auth(admin)).send({ seats: 5 })).status).toBe(404);
    });
  });

  describe('viewing my bookings', () => {
    it('returns only the caller\'s bookings, newest first, with event details', async () => {
      await book(user, eventId, { tickets: 1 });
      t.clock.now = new Date(t.clock.now.getTime() + 60_000);
      await book(user, eventId, { tickets: 2 });
      await book(other, eventId, { tickets: 4 });
      const res = await request(t.app).get('/api/bookings/me').set(auth(user));
      expect(res.status).toBe(200);
      expect(res.body.map((b: { tickets: number }) => b.tickets)).toEqual([2, 1]);
      expect(res.body[0].event).toMatchObject({ id: eventId, name: 'Rock Night', venue: 'City Arena' });
      expect(res.body[0].cancellable).toBe(true);
    });
    it('marks bookings for started events as not cancellable', async () => {
      await book(user, eventId, { tickets: 1 });
      t.clock.now = new Date(hoursFromNow(60));
      const res = await request(t.app).get('/api/bookings/me').set(auth(user));
      expect(res.body[0].cancellable).toBe(false);
    });
  });

  describe('cancelling', () => {
    let bookingId: number;
    const cancel = (tok: string, id = bookingId) => request(t.app).post(`/api/bookings/${id}/cancel`).set(auth(tok));
    beforeEach(async () => { bookingId = (await book(user, eventId, { tickets: 4 })).body.id; });

    it('marks the booking cancelled and returns the tickets to the seats', async () => {
      expect(await seats()).toBe(6);
      const res = await cancel(user);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('cancelled');
      expect(await seats()).toBe(10);
    });
    it('cannot be cancelled twice, and seats are only returned once', async () => {
      await cancel(user);
      const again = await cancel(user);
      expect(again.status).toBe(409);
      expect(again.body.error).toMatch(/already cancelled/i);
      expect(await seats()).toBe(10);
    });
    it('only the booking owner can cancel it', async () => {
      const res = await cancel(other);
      expect(res.status).toBe(403);
      expect(await seats()).toBe(6);
    });
    it('not even an admin can cancel someone else\'s booking', async () => {
      expect((await cancel(admin)).status).toBe(403);
    });
    it('cannot be cancelled once the event has started', async () => {
      t.clock.now = new Date(hoursFromNow(49));
      const res = await cancel(user);
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already started/i);
      expect(await seats()).toBe(6);
    });
    it('404s for an unknown booking', async () => expect((await cancel(user, 999)).status).toBe(404));
  });

  it('deleting an event removes its bookings', async () => {
    await book(user, eventId, { tickets: 1 });
    await request(t.app).delete(`/api/events/${eventId}`).set(auth(admin));
    expect((await request(t.app).get('/api/bookings/me').set(auth(user))).body).toEqual([]);
  });
});
