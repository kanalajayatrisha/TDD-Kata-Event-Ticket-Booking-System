import { describe, it, expect } from 'vitest';
import { bookingState, eventState, formatMoney, toLocalInput, fromLocalInput } from '../src/lib';

const now = new Date('2026-12-11T10:00:00Z');
const ev = (over = {}) => ({ id: 1, code: 'A', name: 'n', venue: 'v', category: 'c', date: '2026-12-13T10:00:00Z', price: 5, seatsAvailable: 3, ...over });

describe('eventState', () => {
  it('is open when upcoming with seats', () => expect(eventState(ev(), now)).toBe('open'));
  it('is sold-out with no seats', () => expect(eventState(ev({ seatsAvailable: 0 }), now)).toBe('sold-out'));
  it('is started once the start time has passed, even with seats', () =>
    expect(eventState(ev({ date: '2026-12-11T09:00:00Z' }), now)).toBe('started'));
});

describe('bookingState', () => {
  it('reflects cancelled bookings', () => expect(bookingState({ status: 'cancelled', cancellable: false })).toBe('cancelled'));
  it('is cancellable when the server says so', () => expect(bookingState({ status: 'confirmed', cancellable: true })).toBe('active'));
  it('is locked once the event starts', () => expect(bookingState({ status: 'confirmed', cancellable: false })).toBe('locked'));
});

describe('formatMoney', () => {
  it('formats with two decimals', () => expect(formatMoney(25)).toBe('$25.00'));
  it('formats cents', () => expect(formatMoney(0.3)).toBe('$0.30'));
});

describe('datetime-local conversion', () => {
  it('round-trips an ISO date', () => {
    const iso = '2026-12-13T10:30:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
  });
});

import { bookingRef, filterBookings, seatsLabel, sortParams } from '../src/lib';

describe('bookingRef', () => {
  it('pads the id into a friendly reference', () => expect(bookingRef(42)).toBe('BK-0042'));
  it('does not truncate big ids', () => expect(bookingRef(123456)).toBe('BK-123456'));
});

describe('sortParams', () => {
  it('maps a dropdown value onto API params', () => {
    expect(sortParams('price-desc')).toEqual({ sort: 'price', order: 'desc' });
    expect(sortParams('name-asc')).toEqual({ sort: 'name', order: 'asc' });
  });
  it('falls back to soonest first for unknown values', () => expect(sortParams('???')).toEqual({ sort: 'date', order: 'asc' }));
});

describe('seatsLabel', () => {
  it('says when sold out', () => expect(seatsLabel(0)).toBe('No seats left'));
  it('creates urgency when few are left', () => {
    expect(seatsLabel(1)).toBe('Only 1 seat left');
    expect(seatsLabel(10)).toBe('Only 10 seats left');
  });
  it('is calm otherwise', () => expect(seatsLabel(11)).toBe('11 seats left'));
});

describe('filterBookings', () => {
  const b = (id: number, status: 'confirmed' | 'cancelled') => ({ id, status });
  const list = [b(1, 'confirmed'), b(2, 'cancelled'), b(3, 'confirmed')];
  it('returns everything for "all"', () => expect(filterBookings(list, 'all')).toHaveLength(3));
  it('keeps only confirmed bookings for "confirmed"', () => expect(filterBookings(list, 'confirmed').map((x) => x.id)).toEqual([1, 3]));
  it('keeps only cancelled bookings for "cancelled"', () => expect(filterBookings(list, 'cancelled').map((x) => x.id)).toEqual([2]));
});
