import type { Db } from './db';
import { badRequest, conflict, forbidden, notFound } from './errors';
import { EventDto, EventService, toDto } from './eventService';

export interface BookingDto {
  id: number; eventId: number; tickets: number; unitPrice: number; totalPrice: number;
  bookedAt: string; status: 'confirmed' | 'cancelled'; cancellable: boolean; event: EventDto;
}
interface BookingRow {
  id: number; user_id: number; event_id: number; tickets: number; unit_price: number;
  total_price: number; booked_at: string; status: 'confirmed' | 'cancelled';
}

/** Money is rounded to cents so 3 x 0.10 is 0.30, not 0.30000000000000004. */
const money = (n: number) => Math.round(n * 100) / 100;

/** Booking and cancellation. Seat changes and the booking record always move together in one transaction. */
export class BookingService {
  constructor(private db: Db, private events: EventService, private now: () => Date) {}

  private started(e: EventDto) { return new Date(e.date) <= this.now(); }

  private toDto(row: BookingRow): BookingDto {
    const event = this.events.get(row.event_id);
    return {
      id: row.id, eventId: row.event_id, tickets: row.tickets, unitPrice: row.unit_price,
      totalPrice: row.total_price, bookedAt: row.booked_at, status: row.status,
      cancellable: row.status === 'confirmed' && !this.started(event), event,
    };
  }

  book(userId: number, eventId: number, input: Record<string, unknown>): BookingDto {
    const event = this.events.get(eventId);
    const n = input.tickets;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1) {
      throw badRequest('Tickets must be a whole number of at least 1');
    }
    if (this.started(event)) throw conflict('This event has already started and can no longer be booked');
    if (event.seatsAvailable === 0) throw conflict('This event is sold out');
    if (n > event.seatsAvailable) {
      throw conflict(`Only ${event.seatsAvailable} seats are available for this event`);
    }
    return this.db.transaction(() => {
      // The WHERE guard keeps seats from going negative even if two requests race.
      const moved = this.db.prepare(
        'UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?',
      ).run(n, eventId, n);
      if (moved.changes !== 1) throw conflict('Those seats were just taken. Please try again');
      const info = this.db.prepare(
        'INSERT INTO bookings (user_id,event_id,tickets,unit_price,total_price,booked_at,status) VALUES (?,?,?,?,?,?,?)',
      ).run(userId, eventId, n, event.price, money(event.price * n), this.now().toISOString(), 'confirmed');
      return this.toDto(this.row(Number(info.lastInsertRowid)));
    })();
  }

  private row(id: number): BookingRow {
    const r = this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as BookingRow | undefined;
    if (!r) throw notFound('Booking not found');
    return r;
  }

  forUser(userId: number): BookingDto[] {
    const rows = this.db.prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY booked_at DESC, id DESC').all(userId) as BookingRow[];
    return rows.map((r) => this.toDto(r));
  }

  cancel(userId: number, bookingId: number): BookingDto {
    const b = this.row(bookingId);
    if (b.user_id !== userId) throw forbidden('You can only cancel your own bookings');
    if (b.status === 'cancelled') throw conflict('This booking is already cancelled');
    if (this.started(this.events.get(b.event_id))) throw conflict('This event has already started, so the booking can no longer be cancelled');
    this.db.transaction(() => {
      this.db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(bookingId);
      this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id=?').run(b.tickets, b.event_id);
    })();
    return this.toDto(this.row(bookingId));
  }
}
