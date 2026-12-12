import type { Db } from './db';

export interface TopEvent { id: number; code: string; name: string; ticketsSold: number; revenue: number }
export interface StatsDto {
  events: { total: number; upcoming: number };
  bookings: { confirmed: number; cancelled: number };
  ticketsSold: number;
  revenue: number;
  topEvents: TopEvent[];
}

const TOP_N = 5;
/** Sums of REAL columns are rounded to cents to avoid float noise such as 0.30000000000000004. */
const money = (n: number) => Math.round(n * 100) / 100;

/** Read-only sales summary for the admin dashboard. Only confirmed bookings count as sales. */
export class StatsService {
  constructor(private db: Db, private now: () => Date) {}

  summary(): StatsDto {
    const events = this.db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(starts_at > ?), 0) AS upcoming FROM events')
      .get(this.now().toISOString()) as { total: number; upcoming: number };
    const sales = this.db.prepare(`
      SELECT COALESCE(SUM(status='confirmed'), 0) AS confirmed,
             COALESCE(SUM(status='cancelled'), 0) AS cancelled,
             COALESCE(SUM(CASE WHEN status='confirmed' THEN tickets END), 0) AS tickets,
             COALESCE(SUM(CASE WHEN status='confirmed' THEN total_price END), 0) AS revenue
      FROM bookings`).get() as { confirmed: number; cancelled: number; tickets: number; revenue: number };
    const top = this.db.prepare(`
      SELECT e.id, e.code, e.name, SUM(b.tickets) AS ticketsSold, SUM(b.total_price) AS revenue
      FROM bookings b JOIN events e ON e.id = b.event_id
      WHERE b.status = 'confirmed'
      GROUP BY e.id ORDER BY revenue DESC, e.id ASC LIMIT ?`).all(TOP_N) as unknown as TopEvent[];
    return {
      events: { total: Number(events.total), upcoming: Number(events.upcoming) },
      bookings: { confirmed: Number(sales.confirmed), cancelled: Number(sales.cancelled) },
      ticketsSold: Number(sales.tickets),
      revenue: money(sales.revenue),
      topEvents: top.map((t) => ({ ...t, ticketsSold: Number(t.ticketsSold), revenue: money(t.revenue) })),
    };
  }
}
