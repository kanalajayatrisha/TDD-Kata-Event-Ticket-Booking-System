import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { formatDate, formatMoney, fromLocalInput, toLocalInput } from '../lib';
import type { EventItem, Stats } from '../types';
import { CategoryChip, Empty, ErrorText, Modal } from './ui';

type Dialog = { kind: 'form'; event?: EventItem } | { kind: 'seats'; event: EventItem } | null;

export default function AdminPage({ notify }: { notify: (k: 'ok' | 'error', t: string) => void }) {
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);

  const load = useCallback(async () => {
    try { setEvents(await api.searchEvents(showPast ? { includePast: 'true' } : {})); }
    catch (e) { notify('error', e instanceof ApiError ? e.message : 'Could not load events'); }
    // The summary is a nicety: if it fails the management table still works.
    api.stats().then(setStats).catch(() => setStats(null));
  }, [notify, showPast]);
  useEffect(() => { load(); }, [load]);

  async function remove(e: EventItem) {
    try { await api.deleteEvent(e.id); notify('ok', `Deleted ${e.name}`); }
    catch (err) { notify('error', err instanceof ApiError ? err.message : 'Could not delete'); }
    setDeleting(null); load();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Manage events</h1>
        <button className="btn-primary" onClick={() => setDialog({ kind: 'form' })}>Add event</button>
      </div>
      <p className="mt-1 text-sm text-muted">Deleting an event also removes the bookings made for it.</p>
      {stats && <StatsPanel stats={stats} />}
      <label className="mt-6 flex w-fit items-center gap-2 text-sm">
        <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} /> Show past events
      </label>
      <div className="mt-3">
        {events?.length === 0 && <Empty title="No upcoming events" hint="Add your first event to put it on the homepage." />}
        {!!events?.length && (
          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-line bg-mist text-muted">
                <tr><th className="p-3">Event</th><th className="p-3">When</th><th className="p-3">Price</th><th className="p-3">Seats</th><th className="p-3 text-right">Actions</th></tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id} className="border-b border-line last:border-0">
                    <td className="p-3"><p className="font-semibold">{e.name}</p><p className="text-muted">{e.venue} · {e.code}</p><CategoryChip category={e.category} />{new Date(e.date) <= new Date() && <span className="ml-2 rounded-full bg-line px-2.5 py-0.5 text-xs font-semibold text-muted">Started</span>}</td>
                    <td className="p-3 whitespace-nowrap">{formatDate(e.date)}</td>
                    <td className="p-3">{formatMoney(e.price)}</td>
                    <td className="p-3">{e.seatsAvailable}</td>
                    <td className="p-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button className="btn-ghost !px-3 !py-1.5" onClick={() => setDialog({ kind: 'seats', event: e })}>Add seats</button>
                        <button className="btn-ghost !px-3 !py-1.5" onClick={() => setDialog({ kind: 'form', event: e })}>Edit</button>
                        {deleting === e.id ? (
                          <><button className="btn-danger !px-3 !py-1.5" onClick={() => remove(e)}>Confirm delete</button>
                            <button className="btn-ghost !px-3 !py-1.5" onClick={() => setDeleting(null)}>Keep</button></>
                        ) : <button className="btn-ghost !px-3 !py-1.5 text-danger" onClick={() => setDeleting(e.id)}>Delete</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {dialog?.kind === 'form' && <EventForm event={dialog.event} onClose={() => setDialog(null)} onSaved={(m) => { setDialog(null); notify('ok', m); load(); }} />}
      {dialog?.kind === 'seats' && <SeatsForm event={dialog.event} onClose={() => setDialog(null)} onSaved={(m) => { setDialog(null); notify('ok', m); load(); }} />}
    </div>
  );
}

function EventForm({ event, onClose, onSaved }: { event?: EventItem; onClose: () => void; onSaved: (m: string) => void }) {
  const [f, setF] = useState({
    code: event?.code ?? '', name: event?.name ?? '', venue: event?.venue ?? '', category: event?.category ?? 'concert',
    date: event ? toLocalInput(event.date) : '', price: String(event?.price ?? ''), seats: String(event?.seatsAvailable ?? ''),
  });
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    const body = { ...f, date: f.date ? fromLocalInput(f.date) : '', price: Number(f.price), seats: Number(f.seats) };
    try {
      if (event) await api.updateEvent(event.id, body); else await api.createEvent(body);
      onSaved(event ? `Saved changes to ${f.name}` : `Added ${f.name}`);
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save the event'); }
  }

  return (
    <Modal title={event ? 'Edit event' : 'Add event'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="a-code">Event code</label><input id="a-code" className="field" value={f.code} onChange={set('code')} required /></div>
          <div><label className="label" htmlFor="a-cat">Category</label>
            <input id="a-cat" className="field" list="cats" value={f.category} onChange={set('category')} required />
            <datalist id="cats"><option value="concert" /><option value="conference" /><option value="sports" /><option value="theatre" /></datalist></div>
        </div>
        <div><label className="label" htmlFor="a-name">Name</label><input id="a-name" className="field" value={f.name} onChange={set('name')} required /></div>
        <div><label className="label" htmlFor="a-venue">Venue</label><input id="a-venue" className="field" value={f.venue} onChange={set('venue')} required /></div>
        <div><label className="label" htmlFor="a-date">Date and time</label><input id="a-date" type="datetime-local" className="field" value={f.date} onChange={set('date')} required /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="a-price">Ticket price ($)</label><input id="a-price" type="number" min="0" step="0.01" className="field" value={f.price} onChange={set('price')} required /></div>
          <div><label className="label" htmlFor="a-seats">Seats available</label><input id="a-seats" type="number" min="0" step="1" className="field" value={f.seats} onChange={set('seats')} required /></div>
        </div>
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full">{event ? 'Save changes' : 'Add event'}</button>
      </form>
    </Modal>
  );
}

function SeatsForm({ event, onClose, onSaved }: { event: EventItem; onClose: () => void; onSaved: (m: string) => void }) {
  const [seats, setSeats] = useState('10');
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    try { const u = await api.addSeats(event.id, Number(seats)); onSaved(`${event.name} now has ${u.seatsAvailable} seats`); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not add seats'); }
  }
  return (
    <Modal title={`Add seats to ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-muted">Currently {event.seatsAvailable} seats available.</p>
        <div><label className="label" htmlFor="s-add">Seats to add</label><input id="s-add" type="number" min="1" step="1" className="field" value={seats} onChange={(e) => setSeats(e.target.value)} required /></div>
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full">Add seats</button>
      </form>
    </Modal>
  );
}

function StatsPanel({ stats: s }: { stats: Stats }) {
  const cards: [string, string][] = [
    ['Revenue', formatMoney(s.revenue)], ['Tickets sold', String(s.ticketsSold)],
    ['Confirmed bookings', String(s.bookings.confirmed)], ['Cancelled bookings', String(s.bookings.cancelled)],
    ['Upcoming events', String(s.events.upcoming)],
  ];
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-[2fr_1fr]">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Sales summary">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-display text-2xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-label="Best sellers" className="rounded-2xl border border-line bg-white p-4">
        <h2 className="text-sm font-bold">Best sellers</h2>
        {s.topEvents.length === 0 && <p className="mt-2 text-sm text-muted">No sales yet.</p>}
        <ol className="mt-2 space-y-2 text-sm">
          {s.topEvents.map((t) => (
            <li key={t.id} className="flex justify-between gap-2">
              <span className="truncate">{t.name}</span><span className="font-semibold">{formatMoney(t.revenue)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
