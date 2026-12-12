import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { api, ApiError, loadSession, saveSession, setExpiredHandler } from '../src/api';

const reply = (status: number, body?: unknown) =>
  vi.fn().mockResolvedValue({ status, ok: status < 400, json: async () => body ?? {} });

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('session storage', () => {
  it('round-trips and clears a session', () => {
    const s = { token: 't', user: { id: 1, name: 'A', email: 'a@x.com', role: 'user' as const } };
    saveSession(s);
    expect(loadSession()).toEqual(s);
    saveSession(null);
    expect(loadSession()).toBeNull();
  });
  it('ignores corrupt stored data', () => {
    localStorage.setItem('ticket.session', '{oops');
    expect(loadSession()).toBeNull();
  });
});

describe('request helper', () => {
  it('sends the bearer token and JSON body', async () => {
    saveSession({ token: 'abc', user: { id: 1, name: 'A', email: 'a@x.com', role: 'user' } });
    const fetchMock = reply(201, { id: 5 });
    vi.stubGlobal('fetch', fetchMock);
    await api.book(3, 2);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/events/3/book');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer abc');
    expect(JSON.parse(init.body)).toEqual({ tickets: 2 });
  });

  it('only puts non-empty filters in the query string', async () => {
    const fetchMock = reply(200, []);
    vi.stubGlobal('fetch', fetchMock);
    await api.searchEvents({ name: 'jazz', venue: '', sort: 'price', order: 'desc' });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/events/search?name=jazz&sort=price&order=desc');
  });

  it('turns error responses into ApiError with the server message', async () => {
    vi.stubGlobal('fetch', reply(409, { error: 'This event is sold out' }));
    await expect(api.book(1, 1)).rejects.toMatchObject({ status: 409, message: 'This event is sold out' });
    await expect(api.book(1, 1)).rejects.toBeInstanceOf(ApiError);
  });

  it('uses a generic message when the error body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 502, ok: false, json: async () => { throw new Error('html'); } }));
    await expect(api.myBookings()).rejects.toThrow(/something went wrong/i);
  });

  it('handles 204 No Content', async () => {
    vi.stubGlobal('fetch', reply(204));
    await expect(api.deleteEvent(1)).resolves.toBeUndefined();
  });

  it('notifies the app when a logged-in request gets a 401', async () => {
    saveSession({ token: 'old', user: { id: 1, name: 'A', email: 'a@x.com', role: 'user' } });
    const expired = vi.fn();
    setExpiredHandler(expired);
    vi.stubGlobal('fetch', reply(401, { error: 'Invalid or expired token' }));
    await expect(api.myBookings()).rejects.toBeInstanceOf(ApiError);
    expect(expired).toHaveBeenCalledOnce();
  });

  it('does not treat a failed login as an expired session', async () => {
    const expired = vi.fn();
    setExpiredHandler(expired);
    vi.stubGlobal('fetch', reply(401, { error: 'Invalid email or password' }));
    await expect(api.login({ email: 'a@x.com', password: 'x' })).rejects.toBeInstanceOf(ApiError);
    expect(expired).not.toHaveBeenCalled();
  });
});
