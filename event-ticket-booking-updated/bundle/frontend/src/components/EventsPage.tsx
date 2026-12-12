import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { eventState, formatDate, formatMoney, LOW_SEATS, seatsLabel, SORT_OPTIONS, sortParams } from '../lib';
import type { EventFilters, EventItem } from '../types';
import { CategoryChip, Empty, ErrorText, Modal } from './ui';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export default function EventsPage({ notify }: { notify: (kind: 'ok' | 'error', text: string) => void }) {
  const [filters, setFilters] = useState<EventFilters>({});
  const [sortKey, setSortKey] = useState('date-asc');
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState<EventItem | null>(null);

  const load = useCallback(async () => {
    try { setEvents(await api.searchEvents({ ...filters, ...sortParams(sortKey) })); setError(''); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load events'); }
  }, [filters, sortKey]);

  // Debounce so typing in a text filter does not fire a request per keystroke.
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const set = (k: keyof EventFilters) => (e: { target: { value: string } }) => setFilters({ ...filters, [k]: e.target.value });
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Upcoming events</h1>
      <form className="mt-5 grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => e.preventDefault()} aria-label="Search events">
        <div><label className="label" htmlFor="f-name">Event name</label><input id="f-name" className="field" placeholder="Jazz, summit…" value={filters.name ?? ''} onChange={set('name')} /></div>
        <div><label className="label" htmlFor="f-venue">Venue</label><input id="f-venue" className="field" placeholder="Arena, hall…" value={filters.venue ?? ''} onChange={set('venue')} /></div>
        <div><label className="label" htmlFor="f-cat">Category</label>
          <select id="f-cat" className="field capitalize" value={filters.category ?? ''} onChange={set('category')}>
            <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="f-min">Min price</label><input id="f-min" type="number" min="0" className="field" value={filters.minPrice ?? ''} onChange={set('minPrice')} /></div>
          <div><label className="label" htmlFor="f-max">Max price</label><input id="f-max" type="number" min="0" className="field" value={filters.maxPrice ?? ''} onChange={set('maxPrice')} /></div>
        </div>
        <div><label className="label" htmlFor="f-from">From</label><input id="f-from" type="date" className="field" value={filters.from ?? ''} onChange={set('from')} /></div>
        <div><label className="label" htmlFor="f-to">To</label><input id="f-to" type="date" className="field" value={filters.to ?? ''} onChange={(e) => setFilters({ ...filters, to: e.target.value ? `${e.target.value}T23:59:59` : '' })} /></div>
        <div><label className="label" htmlFor="f-sort">Sort by</label>
          <select id="f-sort" className="field" value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
            {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></div>
        {hasFilters && <div className="flex items-end"><button type="button" className="btn-ghost w-full" onClick={() => setFilters({})}>Clear filters</button></div>}
      </form>

      <div className="mt-6 space-y-4">
        <ErrorText>{error}</ErrorText>
        {events === null && !error && <p className="text-muted">Loading events…</p>}
        {events?.length === 0 && (hasFilters
          ? <Empty title="No events match those filters" hint="Try widening the price range or clearing a filter." />
          : <Empty title="No upcoming events yet" hint="Check back soon, or ask an admin to add some." />)}
        {events?.map((e) => <EventTicket key={e.id} event={e} onBook={() => setBooking(e)} />)}
      </div>

      {booking && <BookModal event={booking} onClose={() => setBooking(null)}
        onBooked={(msg) => { setBooking(null); notify('ok', msg); load(); }} onError={(m) => { notify('error', m); load(); }} />}
    </div>
  );
}

function EventTicket({ event: e, onBook }: { event: EventItem; onBook: () => void }) {
  const state = eventState(e);
  const label = state === 'started' ? 'Already started' : state === 'sold-out' ? 'Sold out' : 'Book tickets';
  return (
    <article className="ticket">
      <div className="p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-2"><CategoryChip category={e.category} /><span className="text-xs text-muted">Code {e.code}</span></div>
        <h2 className="mt-2 text-2xl font-bold leading-tight">{e.name}</h2>
        <p className="mt-1 text-muted">{e.venue}</p>
        <p className="mt-3 text-sm font-medium">{formatDate(e.date)}</p>
      </div>
      <div className="ticket-stub">
        <div>
          <p className="font-display text-3xl font-extrabold">{formatMoney(e.price)}</p>
          <p className={`text-sm ${e.seatsAvailable > 0 && e.seatsAvailable <= LOW_SEATS ? 'font-semibold text-danger' : 'text-muted'}`}>
            {seatsLabel(e.seatsAvailable)}
          </p>
        </div>
        <button className="btn-stub w-full" disabled={state !== 'open'} onClick={onBook}>{label}</button>
      </div>
    </article>
  );
}

function BookModal({ event: e, onClose, onBooked, onError }: {
  event: EventItem; onClose: () => void; onBooked: (msg: string) => void; onError: (msg: string) => void;
}) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = Number.isInteger(tickets) && tickets >= 1 && tickets <= e.seatsAvailable;

  async function confirm() {
    setBusy(true); setError('');
    try {
      const b = await api.book(e.id, tickets);
      onBooked(`Booked ${b.tickets} ticket${b.tickets > 1 ? 's' : ''} for ${e.name}`);
    } catch (err) {
      const m = err instanceof ApiError ? err.message : 'Booking failed. Please try again';
      setError(m); onError(m);
    } finally { setBusy(false); }
  }

  return (
    <Modal title={`Book ${e.name}`} onClose={onClose}>
      <p className="text-sm text-muted">{e.venue} · {formatDate(e.date)}</p>
      <label className="label mt-5" htmlFor="tickets">Number of tickets</label>
      <div className="flex items-center gap-2">
        <button className="btn-ghost h-10 w-10 !p-0" aria-label="One fewer ticket" onClick={() => setTickets(Math.max(1, tickets - 1))}>−</button>
        <input id="tickets" type="number" min={1} max={e.seatsAvailable} className="field w-20 text-center" value={Number.isNaN(tickets) ? '' : tickets} onChange={(ev) => setTickets(ev.target.valueAsNumber)} />
        <button className="btn-ghost h-10 w-10 !p-0" aria-label="One more ticket" onClick={() => setTickets(Math.min(e.seatsAvailable, (tickets || 0) + 1))}>+</button>
        <span className="text-sm text-muted">{e.seatsAvailable} available</span>
      </div>
      {!valid && <p className="mt-2 text-sm text-danger">Choose a whole number from 1 to {e.seatsAvailable}.</p>}
      <div className="mt-5 flex items-baseline justify-between border-t border-dashed border-line pt-4">
        <span className="text-muted">Total</span>
        <span className="font-display text-2xl font-extrabold">{valid ? formatMoney(Math.round(e.price * tickets * 100) / 100) : '—'}</span>
      </div>
      <div className="mt-4"><ErrorText>{error}</ErrorText></div>
      <button className="btn-primary mt-4 w-full" disabled={!valid || busy} onClick={confirm}>{busy ? 'Booking…' : 'Confirm booking'}</button>
    </Modal>
  );
}
