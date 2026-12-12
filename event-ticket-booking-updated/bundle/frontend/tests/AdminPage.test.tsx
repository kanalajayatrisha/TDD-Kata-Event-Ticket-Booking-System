import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeEvent } from './fixtures';

vi.mock('../src/api', async (orig) => ({
  ...(await orig<typeof import('../src/api')>()),
  api: { searchEvents: vi.fn(), stats: vi.fn(), createEvent: vi.fn(), updateEvent: vi.fn(), deleteEvent: vi.fn(), addSeats: vi.fn() },
}));
import { api, ApiError } from '../src/api';
import AdminPage from '../src/components/AdminPage';

const notify = vi.fn();
const stats = {
  events: { total: 8, upcoming: 6 }, bookings: { confirmed: 12, cancelled: 3 }, ticketsSold: 30, revenue: 1234.5,
  topEvents: [{ id: 1, code: 'JAZ-001', name: 'Midnight Jazz', ticketsSold: 20, revenue: 900 }],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.searchEvents).mockResolvedValue([makeEvent({ name: 'Midnight Jazz' })]);
  vi.mocked(api.stats).mockResolvedValue(stats);
});

describe('AdminPage', () => {
  it('shows the sales summary and best sellers', async () => {
    render(<AdminPage notify={notify} />);
    expect(await screen.findByText('$1,234.50')).toBeInTheDocument();
    expect(screen.getByText('30')).toBeInTheDocument();
    const best = screen.getByRole('region', { name: 'Best sellers' });
    expect(within(best).getByText('Midnight Jazz')).toBeInTheDocument();
    expect(within(best).getByText('$900.00')).toBeInTheDocument();
  });

  it('can include past events', async () => {
    render(<AdminPage notify={notify} />);
    await screen.findByText('$1,234.50');
    await userEvent.click(screen.getByLabelText('Show past events'));
    await waitFor(() => expect(api.searchEvents).toHaveBeenLastCalledWith({ includePast: 'true' }));
  });

  it('flags events that have already started', async () => {
    vi.mocked(api.searchEvents).mockResolvedValue([makeEvent({ date: '2020-01-01T10:00:00Z' })]);
    render(<AdminPage notify={notify} />);
    expect(await screen.findByText('Started')).toBeInTheDocument();
  });

  it('adds seats through the dialog', async () => {
    vi.mocked(api.addSeats).mockResolvedValue(makeEvent({ seatsAvailable: 130 }));
    render(<AdminPage notify={notify} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add seats' }));
    const input = screen.getByLabelText('Seats to add');
    await userEvent.clear(input);
    await userEvent.type(input, '10');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add seats' }));
    await waitFor(() => expect(api.addSeats).toHaveBeenCalledWith(1, 10));
  });

  it('shows the duplicate-code error from the server when adding an event', async () => {
    vi.mocked(api.createEvent).mockRejectedValue(new ApiError(409, 'An event with code "X" already exists'));
    render(<AdminPage notify={notify} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add event' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Event code'), 'X');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'N');
    await userEvent.type(within(dialog).getByLabelText('Venue'), 'V');
    await userEvent.type(within(dialog).getByLabelText('Date and time'), '2030-01-01T10:00');
    await userEvent.type(within(dialog).getByLabelText('Ticket price ($)'), '10');
    await userEvent.type(within(dialog).getByLabelText('Seats available'), '10');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add event' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already exists');
  });

  it('asks for confirmation before deleting', async () => {
    vi.mocked(api.deleteEvent).mockResolvedValue(undefined);
    render(<AdminPage notify={notify} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(api.deleteEvent).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => expect(api.deleteEvent).toHaveBeenCalledWith(1));
  });
});
