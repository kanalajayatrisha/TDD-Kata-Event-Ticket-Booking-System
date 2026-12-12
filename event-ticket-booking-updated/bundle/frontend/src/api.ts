import type { Booking, EventFilters, EventItem, Stats, User } from './types';

const SESSION_KEY = 'ticket.session';
export interface Session { token: string; user: User }

export function loadSession(): Session | null {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null'); } catch { return null; }
}
export function saveSession(s: Session | null) {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY);
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Called when the server rejects our token, so the app can send the person back to sign in. */
let onExpired: () => void = () => {};
export const setExpiredHandler = (fn: () => void) => { onExpired = fn; };

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const session = loadSession();
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && session) onExpired();
    throw new ApiError(res.status, data.error ?? 'Something went wrong. Please try again');
  }
  return data as T;
}

const qs = (f: EventFilters) => {
  const p = new URLSearchParams();
  Object.entries(f).forEach(([k, v]) => v && p.set(k, v));
  return p.toString();
};

export const api = {
  register: (b: { name: string; email: string; password: string }) => request<User>('POST', '/auth/register', b),
  login: (b: { email: string; password: string }) => request<Session>('POST', '/auth/login', b),
  me: () => request<User>('GET', '/auth/me'),
  stats: () => request<Stats>('GET', '/admin/stats'),
  searchEvents: (f: EventFilters) => request<EventItem[]>('GET', `/events/search?${qs(f)}`),
  createEvent: (b: unknown) => request<EventItem>('POST', '/events', b),
  updateEvent: (id: number, b: unknown) => request<EventItem>('PUT', `/events/${id}`, b),
  deleteEvent: (id: number) => request<void>('DELETE', `/events/${id}`),
  addSeats: (id: number, seats: number) => request<EventItem>('POST', `/events/${id}/add-seats`, { seats }),
  book: (id: number, tickets: number) => request<Booking>('POST', `/events/${id}/book`, { tickets }),
  myBookings: () => request<Booking[]>('GET', '/bookings/me'),
  cancelBooking: (id: number) => request<Booking>('POST', `/bookings/${id}/cancel`),
};
