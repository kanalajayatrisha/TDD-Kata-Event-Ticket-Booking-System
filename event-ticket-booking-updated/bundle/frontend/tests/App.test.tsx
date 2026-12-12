import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../src/api', async (orig) => ({
  ...(await orig<typeof import('../src/api')>()),
  api: { me: vi.fn(), login: vi.fn(), register: vi.fn(), searchEvents: vi.fn(), myBookings: vi.fn(), stats: vi.fn() },
}));
import { api, ApiError } from '../src/api';
import App from '../src/App';

const session = (role: 'user' | 'admin') => ({ token: 't', user: { id: 1, name: 'Asha', email: 'a@x.com', role } });
const store = (s: ReturnType<typeof session> | null) =>
  s ? localStorage.setItem('ticket.session', JSON.stringify(s)) : localStorage.removeItem('ticket.session');

beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  vi.mocked(api.searchEvents).mockResolvedValue([]);
  vi.mocked(api.myBookings).mockResolvedValue([]);
  vi.mocked(api.stats).mockResolvedValue({ events: { total: 0, upcoming: 0 }, bookings: { confirmed: 0, cancelled: 0 }, ticketsSold: 0, revenue: 0, topEvents: [] });
});

describe('App', () => {
  it('shows the login page when signed out', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('hides the Manage tab from regular users', async () => {
    store(session('user')); vi.mocked(api.me).mockResolvedValue(session('user').user);
    render(<App />);
    await screen.findByRole('heading', { name: 'Upcoming events' });
    expect(screen.queryByRole('button', { name: 'Manage' })).not.toBeInTheDocument();
  });

  it('shows the Manage tab to admins', async () => {
    store(session('admin')); vi.mocked(api.me).mockResolvedValue(session('admin').user);
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Manage' }));
    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument();
  });

  it('checks a stored session with the server and refreshes the user (e.g. role changes)', async () => {
    store(session('user')); vi.mocked(api.me).mockResolvedValue({ ...session('user').user, role: 'admin' });
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Manage' })).toBeInTheDocument();
    expect(api.me).toHaveBeenCalled();
  });

  it('logs out when the stored token is rejected', async () => {
    store(session('user')); vi.mocked(api.me).mockRejectedValue(new ApiError(401, 'Invalid or expired token'));
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('logs out on demand', async () => {
    store(session('user')); vi.mocked(api.me).mockResolvedValue(session('user').user);
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(localStorage.getItem('ticket.session')).toBeNull();
  });
});
