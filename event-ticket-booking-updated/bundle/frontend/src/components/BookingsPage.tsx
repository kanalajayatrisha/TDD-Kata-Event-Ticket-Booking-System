import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { bookingRef, bookingState, BookingFilter, filterBookings, formatDate, formatMoney } from '../lib';
import type { Booking } from '../types';
import { CategoryChip, Empty, ErrorText } from './ui';

const FILTER_LABELS: Record<BookingFilter, string> = { all: 'All', confirmed: 'Confirmed', cancelled: 'Cancelled' };
const BADGE = { active: 'bg-[#DDF2E3] text-ok', locked: 'bg-[#DDF2E3] text-ok', cancelled: 'bg-line text-muted' };

export default function BookingsPage({ notify, onBrowse }: { notify: (k: 'ok' | 'error', t: string) => void; onBrowse: () => void }) {
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState<number | null>(null);
  const [filter, setFilter] = useState<BookingFilter>('all');

  const load = useCallback(async () => {
    try { setItems(await api.myBookings()); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load bookings'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function cancel(b: Booking) {
    try { await api.cancelBooking(b.id); notify('ok', `Cancelled your booking for ${b.event.name}`); }
    catch (e) { notify('error', e instanceof ApiError ? e.message : 'Could not cancel'); }
    setConfirming(null); load();
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">My bookings</h1>
      {!!items?.length && (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter bookings">
          {(['all', 'confirmed', 'cancelled'] as const).map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}
              className={`rounded-full border px-3 py-1 text-sm font-medium ${filter === f ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:bg-mist'}`}>
              {FILTER_LABELS[f]} ({filterBookings(items, f).length})
            </button>
          ))}
        </div>
      )}
      <div className="mt-6 space-y-4">
        <ErrorText>{error}</ErrorText>
        {items === null && !error && <p className="text-muted">Loading your bookings…</p>}
        {items?.length === 0 && (
          <div><Empty title="You have not booked anything yet" hint="Find an event you like and pick your tickets." />
            <div className="mt-4 text-center"><button className="btn-primary" onClick={onBrowse}>Browse events</button></div></div>
        )}
        {items && filterBookings(items, filter).map((b) => {
          const state = bookingState(b);
          return (
            <article key={b.id} className={`ticket ${state === 'cancelled' ? 'opacity-70' : ''}`}>
              <div className="p-5 md:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryChip category={b.event.category} />
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${BADGE[state]}`}>{b.status}</span>
                  <span className="font-mono text-xs text-muted">{bookingRef(b.id)}</span>
                </div>
                <h2 className={`mt-2 text-xl font-bold ${state === 'cancelled' ? 'line-through' : ''}`}>{b.event.name}</h2>
                <p className="text-muted">{b.event.venue} · {formatDate(b.event.date)}</p>
                <p className="mt-3 text-sm text-muted">{b.tickets} × {formatMoney(b.unitPrice)} · booked {formatDate(b.bookedAt)}</p>
              </div>
              <div className="ticket-stub">
                <div><p className="text-xs text-muted">Total</p><p className="font-display text-3xl font-extrabold">{formatMoney(b.totalPrice)}</p></div>
                {state === 'active' && (confirming === b.id ? (
                  <div className="flex gap-2">
                    <button className="btn-danger flex-1" onClick={() => cancel(b)}>Yes, cancel</button>
                    <button className="btn-ghost flex-1" onClick={() => setConfirming(null)}>Keep</button>
                  </div>
                ) : <button className="btn-ghost w-full" onClick={() => setConfirming(b.id)}>Cancel booking</button>)}
                {state === 'locked' && <p className="text-xs text-muted">This event has started, so it can no longer be cancelled.</p>}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
