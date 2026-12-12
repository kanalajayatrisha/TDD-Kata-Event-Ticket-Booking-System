import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeEvent, pastDate } from './fixtures';

vi.mock('../src/api', async (orig) => ({
  ...(await orig<typeof import('../src/api')>()),
  api: { searchEvents: vi.fn(), book: vi.fn() },
}));
import { api, ApiError } from '../src/api';
import EventsPage from '../src/components/EventsPage';

const search = vi.mocked(api.searchEvents);
const book = vi.mocked(api.book);
const notify = vi.fn();

beforeEach(() => { vi.clearAllMocks(); });

describe('EventsPage', () => {
  it('lists upcoming events with their price and seats', async () => {
    search.mockResolvedValue([makeEvent({ name: 'Midnight Jazz', price: 45, seatsAvailable: 120 })]);
    render(<EventsPage notify={notify} />);
    expect(await screen.findByRole('heading', { name: 'Midnight Jazz' })).toBeInTheDocument();
    expect(screen.getByText('$45.00')).toBeInTheDocument();
    expect(screen.getByText('120 seats left')).toBeInTheDocument();
  });

  it('disables Book for sold-out and already-started events', async () => {
    search.mockResolvedValue([
      makeEvent({ id: 1, name: 'Open Show' }),
      makeEvent({ id: 2, name: 'Full Show', seatsAvailable: 0 }),
      makeEvent({ id: 3, name: 'Old Show', date: pastDate }),
    ]);
    render(<EventsPage notify={notify} />);
    await screen.findByText('Open Show');
    expect(screen.getByRole('button', { name: 'Book tickets' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Already started' })).toBeDisabled();
  });

  it('shows an empty state when filters match nothing', async () => {
    search.mockResolvedValue([]);
    render(<EventsPage notify={notify} />);
    expect(await screen.findByText('No upcoming events yet')).toBeInTheDocument();
  });

  it('sends the chosen sort order to the API', async () => {
    search.mockResolvedValue([makeEvent()]);
    render(<EventsPage notify={notify} />);
    await screen.findByText('Midnight Jazz');
    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'price-desc');
    await waitFor(() => expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'price', order: 'desc' })));
  });

  it('sends text filters to the API after typing', async () => {
    search.mockResolvedValue([makeEvent()]);
    render(<EventsPage notify={notify} />);
    await screen.findByText('Midnight Jazz');
    await userEvent.type(screen.getByLabelText('Event name'), 'jazz');
    await waitFor(() => expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'jazz' })));
  });

  it('shows an error message when loading fails', async () => {
    search.mockRejectedValue(new ApiError(500, 'Server on fire'));
    render(<EventsPage notify={notify} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Server on fire');
  });

  describe('booking dialog', () => {
    beforeEach(() => search.mockResolvedValue([makeEvent({ price: 45, seatsAvailable: 5 })]));

    it('updates the total as the number of tickets changes and books that many', async () => {
      book.mockResolvedValue({ tickets: 2 } as never);
      render(<EventsPage notify={notify} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Book tickets' }));
      expect(screen.getByText('$45.00', { selector: 'span' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'One more ticket' }));
      expect(screen.getByText('$90.00')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
      await waitFor(() => expect(book).toHaveBeenCalledWith(1, 2));
      expect(notify).toHaveBeenCalledWith('ok', expect.stringContaining('Booked 2 tickets'));
    });

    it('will not go above the seats available', async () => {
      render(<EventsPage notify={notify} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Book tickets' }));
      const input = screen.getByLabelText('Number of tickets');
      await userEvent.clear(input);
      await userEvent.type(input, '6');
      expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeDisabled();
      expect(screen.getByText(/whole number from 1 to 5/i)).toBeInTheDocument();
    });

    it('shows the server error inside the dialog when booking fails', async () => {
      book.mockRejectedValue(new ApiError(409, 'Those seats were just taken'));
      render(<EventsPage notify={notify} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Book tickets' }));
      await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Those seats were just taken');
    });

    it('closes on Escape', async () => {
      render(<EventsPage notify={notify} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Book tickets' }));
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
