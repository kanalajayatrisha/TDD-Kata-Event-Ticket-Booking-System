import type { Booking, EventItem } from './types';

export type EventState = 'open' | 'sold-out' | 'started';
/** Decides whether the Book button is usable. Started wins over sold out. */
export function eventState(e: EventItem, now = new Date()): EventState {
  if (new Date(e.date) <= now) return 'started';
  return e.seatsAvailable === 0 ? 'sold-out' : 'open';
}

export type BookingState = 'active' | 'locked' | 'cancelled';
export function bookingState(b: Pick<Booking, 'status' | 'cancellable'>): BookingState {
  if (b.status === 'cancelled') return 'cancelled';
  return b.cancellable ? 'active' : 'locked';
}

export const formatMoney = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Friendly booking reference shown to the customer, e.g. BK-0042. */
export const bookingRef = (id: number) => `BK-${String(id).padStart(4, '0')}`;

/** Options for the "Sort by" dropdown; the value maps onto the API's sort/order params. */
export const SORT_OPTIONS = [
  { value: 'date-asc', label: 'Soonest first' },
  { value: 'date-desc', label: 'Latest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name-asc', label: 'Name: A to Z' },
] as const;
export function sortParams(value: string): { sort: string; order: string } {
  const hit = SORT_OPTIONS.find((o) => o.value === value) ?? SORT_OPTIONS[0];
  const [sort, order] = hit.value.split('-');
  return { sort, order };
}

export const LOW_SEATS = 10;
export function seatsLabel(n: number) {
  if (n === 0) return 'No seats left';
  if (n <= LOW_SEATS) return `Only ${n} seat${n === 1 ? '' : 's'} left`;
  return `${n} seats left`;
}

export type BookingFilter = 'all' | 'confirmed' | 'cancelled';
export const filterBookings = <T extends { status: string }>(items: T[], f: BookingFilter) =>
  f === 'all' ? items : items.filter((b) => b.status === f);
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const pad = (n: number) => String(n).padStart(2, '0');
/** ISO (UTC) -> value for <input type="datetime-local"> in the viewer's timezone. */
export function toLocalInput(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v: string) => new Date(v).toISOString();
