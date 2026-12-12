import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeBooking, makeEvent } from './fixtures';

vi.mock('../src/api', async (orig) => ({
  ...(await orig<typeof import('../src/api')>()),
  api: { myBookings: vi.fn(), cancelBooking: vi.fn() },
}));
import { api } from '../src/api';
import BookingsPage from '../src/components/BookingsPage';

const mine = vi.mocked(api.myBookings);
const cancel = vi.mocked(api.cancelBooking);
const notify = vi.fn();
const onBrowse = vi.fn();
const view = () => render(<BookingsPage notify={notify} onBrowse={onBrowse} />);

beforeEach(() => { vi.clearAllMocks(); });

describe('BookingsPage', () => {
  it('invites the person to browse when there are no bookings', async () => {
    mine.mockResolvedValue([]);
    view();
    await screen.findByText('You have not booked anything yet');
    await userEvent.click(screen.getByRole('button', { name: 'Browse events' }));
    expect(onBrowse).toHaveBeenCalled();
  });

  it('shows the reference, ticket count and total of each booking', async () => {
    mine.mockResolvedValue([makeBooking({ id: 7, tickets: 2, unitPrice: 45, totalPrice: 90 })]);
    view();
    expect(await screen.findByText('BK-0007')).toBeInTheDocument();
    expect(screen.getByText('$90.00')).toBeInTheDocument();
    expect(screen.getByText(/2 × \$45\.00/)).toBeInTheDocument();
  });

  it('offers Cancel only on bookings that can still be cancelled', async () => {
    mine.mockResolvedValue([
      makeBooking({ id: 1, event: makeEvent({ name: 'Active Show' }) }),
      makeBooking({ id: 2, cancellable: false, event: makeEvent({ name: 'Started Show' }) }),
      makeBooking({ id: 3, status: 'cancelled', cancellable: false, event: makeEvent({ name: 'Cancelled Show' }) }),
    ]);
    view();
    await screen.findByText('Active Show');
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(1);
    expect(screen.getByText(/can no longer be cancelled/i)).toBeInTheDocument();
  });

  it('asks for confirmation before cancelling, then cancels', async () => {
    mine.mockResolvedValue([makeBooking({ id: 9 })]);
    cancel.mockResolvedValue(makeBooking({ id: 9, status: 'cancelled', cancellable: false }));
    view();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    expect(cancel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith(9));
    expect(notify).toHaveBeenCalledWith('ok', expect.stringContaining('Cancelled'));
  });

  it('lets the person back out of a cancellation', async () => {
    mine.mockResolvedValue([makeBooking()]);
    view();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(cancel).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
  });

  it('filters by status', async () => {
    mine.mockResolvedValue([
      makeBooking({ id: 1, event: makeEvent({ name: 'Active Show' }) }),
      makeBooking({ id: 3, status: 'cancelled', cancellable: false, event: makeEvent({ name: 'Cancelled Show' }) }),
    ]);
    view();
    await screen.findByText('Active Show');
    await userEvent.click(screen.getByRole('button', { name: /^Cancelled/ }));
    expect(screen.queryByText('Active Show')).not.toBeInTheDocument();
    expect(screen.getByText('Cancelled Show')).toBeInTheDocument();
  });
});
