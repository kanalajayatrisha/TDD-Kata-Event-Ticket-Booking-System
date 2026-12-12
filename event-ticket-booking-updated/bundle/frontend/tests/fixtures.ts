import type { Booking, EventItem } from '../src/types';

const FUTURE = new Date(Date.now() + 5 * 86_400_000).toISOString();
const PAST = new Date(Date.now() - 86_400_000).toISOString();

export const makeEvent = (over: Partial<EventItem> = {}): EventItem => ({
  id: 1, code: 'JAZ-001', name: 'Midnight Jazz', venue: 'Blue Note Hall', category: 'concert',
  date: FUTURE, price: 45, seatsAvailable: 120, ...over,
});
export const pastDate = PAST;

export const makeBooking = (over: Partial<Booking> = {}): Booking => ({
  id: 7, eventId: 1, tickets: 2, unitPrice: 45, totalPrice: 90, bookedAt: new Date().toISOString(),
  status: 'confirmed', cancellable: true, event: makeEvent(), ...over,
});
