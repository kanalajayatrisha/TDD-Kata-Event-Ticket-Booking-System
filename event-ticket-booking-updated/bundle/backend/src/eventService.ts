import type { Db } from './db';
import { badRequest, conflict, notFound } from './errors';

export interface EventDto {
  id: number; code: string; name: string; venue: string; category: string;
  date: string; price: number; seatsAvailable: number;
}
interface EventRow {
  id: number; code: string; name: string; venue: string; category: string;
  starts_at: string; price: number; seats_available: number;
}
export interface SearchFilters {
  name?: string; venue?: string; category?: string;
  from?: string; to?: string; minPrice?: string; maxPrice?: string;
  /** date (default) | price | name */
  sort?: string;
  /** asc (default) | desc */
  order?: string;
  /** Include events that already started. The HTTP layer only allows this for admins. */
  includePast?: boolean;
}

/** Whitelist of sortable columns: user input never reaches the SQL text directly. */
const SORT_COLUMNS: Record<string, string> = { date: 'starts_at', price: 'price', name: 'name COLLATE NOCASE' };

export const toDto = (r: EventRow): EventDto => ({
  id: r.id, code: r.code, name: r.name, venue: r.venue, category: r.category,
  date: r.starts_at, price: r.price, seatsAvailable: r.seats_available,
});

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const requiredText = (v: unknown, label: string) => {
  const s = text(v);
  if (!s) throw badRequest(`Event ${label} is required`);
  return s;
};
const isoDate = (v: unknown, label = 'date') => {
  const d = typeof v === 'string' ? new Date(v) : new Date(NaN);
  if (Number.isNaN(d.getTime())) throw badRequest(`Event ${label} must be a valid date and time`);
  return d.toISOString();
};
const price = (v: unknown) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw badRequest('Event price must be a number of 0 or more');
  return v;
};
export const wholeNumber = (v: unknown, min: number, message: string) => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min) throw badRequest(message);
  return v;
};

/** Event CRUD and search. Knows nothing about HTTP. */
export class EventService {
  constructor(private db: Db, private now: () => Date) {}

  private row(id: number): EventRow {
    const r = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow | undefined;
    if (!r) throw notFound('Event not found');
    return r;
  }
  get(id: number) { return toDto(this.row(id)); }

  private assertCodeFree(code: string, exceptId?: number) {
    const hit = this.db.prepare('SELECT id FROM events WHERE code = ?').get(code) as { id: number } | undefined;
    if (hit && hit.id !== exceptId) throw conflict(`An event with code "${code}" already exists`);
  }

  create(input: Record<string, unknown>): EventDto {
    const code = requiredText(input.code, 'code'), name = requiredText(input.name, 'name');
    const venue = requiredText(input.venue, 'venue'), category = requiredText(input.category, 'category').toLowerCase();
    const startsAt = isoDate(input.date), p = price(input.price);
    const seats = wholeNumber(input.seats, 0, 'Event seats must be a whole number of 0 or more');
    this.assertCodeFree(code);
    const info = this.db.prepare(
      'INSERT INTO events (code,name,venue,category,starts_at,price,seats_available) VALUES (?,?,?,?,?,?,?)',
    ).run(code, name, venue, category, startsAt, p, seats);
    return this.get(Number(info.lastInsertRowid));
  }

  /** Partial update: only supplied fields change. */
  update(id: number, input: Record<string, unknown>): EventDto {
    const cur = this.row(id);
    const has = (k: string) => input[k] !== undefined;
    const next = {
      code: has('code') ? requiredText(input.code, 'code') : cur.code,
      name: has('name') ? requiredText(input.name, 'name') : cur.name,
      venue: has('venue') ? requiredText(input.venue, 'venue') : cur.venue,
      category: has('category') ? requiredText(input.category, 'category').toLowerCase() : cur.category,
      starts_at: has('date') ? isoDate(input.date) : cur.starts_at,
      price: has('price') ? price(input.price) : cur.price,
      seats: has('seats') ? wholeNumber(input.seats, 0, 'Event seats must be a whole number of 0 or more') : cur.seats_available,
    };
    this.assertCodeFree(next.code, id);
    this.db.prepare(
      'UPDATE events SET code=?,name=?,venue=?,category=?,starts_at=?,price=?,seats_available=? WHERE id=?',
    ).run(next.code, next.name, next.venue, next.category, next.starts_at, next.price, next.seats, id);
    return this.get(id);
  }

  addSeats(id: number, seats: unknown): EventDto {
    const n = wholeNumber(seats, 1, 'Seats to add must be a whole number of at least 1');
    this.row(id);
    this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(n, id);
    return this.get(id);
  }

  /** Deletes the event; its bookings are removed by the FK cascade. */
  remove(id: number) {
    this.row(id);
    this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
  }

  /** Upcoming events (optionally filtered and sorted); soonest first by default. */
  search(f: SearchFilters = {}): EventDto[] {
    const sortKey = f.sort?.trim() || 'date';
    const order = (f.order?.trim() || 'asc').toLowerCase();
    if (!(sortKey in SORT_COLUMNS)) throw badRequest('sort must be one of: date, price, name');
    if (order !== 'asc' && order !== 'desc') throw badRequest('order must be asc or desc');

    const where: string[] = [];
    const args: (string | number)[] = [];
    if (!f.includePast) { where.push('starts_at > ?'); args.push(this.now().toISOString()); }
    const like = (col: string, v?: string) => {
      if (v?.trim()) { where.push(`${col} LIKE ? ESCAPE '\\'`); args.push(`%${v.trim().replace(/[\\%_]/g, '\\$&')}%`); }
    };
    like('name', f.name); like('venue', f.venue);
    if (f.category?.trim()) { where.push('category = ?'); args.push(f.category.trim().toLowerCase()); }
    if (f.from) { where.push('starts_at >= ?'); args.push(isoDate(f.from, 'range start')); }
    if (f.to) { where.push('starts_at <= ?'); args.push(isoDate(f.to, 'range end')); }
    for (const [key, op] of [['minPrice', '>='], ['maxPrice', '<=']] as const) {
      const raw = f[key];
      if (raw === undefined || raw === '') continue;
      const n = Number(raw);
      if (!Number.isFinite(n)) throw badRequest(`${key} must be a number`);
      where.push(`price ${op} ?`); args.push(n);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    // id breaks ties so the order is stable between requests.
    const sql = `SELECT * FROM events ${clause} ORDER BY ${SORT_COLUMNS[sortKey]} ${order.toUpperCase()}, id ASC`;
    const rows = this.db.prepare(sql).all(...args) as EventRow[];
    return rows.map(toDto);
  }
}
