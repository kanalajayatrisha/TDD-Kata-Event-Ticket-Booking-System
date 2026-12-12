import bcrypt from 'bcryptjs';
import type { Db } from './db';
import { EventService } from './eventService';

/** Creates the admin account if it does not exist yet. Safe to call on every start. */
export function ensureAdmin(db: Db, email: string, password: string) {
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return;
  db.prepare("INSERT INTO users (name,email,password_hash,role) VALUES ('Admin', ?, ?, 'admin')")
    .run(email, bcrypt.hashSync(password, 10));
}

const DEMO = [
  ['JAZ-001', 'Midnight Jazz Sessions', 'Blue Note Hall', 'concert', 3, 45, 120],
  ['ROC-002', 'Electric Avenue Live', 'Riverside Arena', 'concert', 6, 85, 400],
  ['DEV-003', 'Build Summit 2027', 'Expo Convention Center', 'conference', 10, 249, 300],
  ['AIC-004', 'Applied AI Conference', 'Tech Park Auditorium', 'conference', 15, 179, 250],
  ['DER-005', 'City Derby: Lions vs Hawks', 'National Stadium', 'sports', 5, 30, 800],
  ['MAR-006', 'Sunrise Half Marathon', 'Lakefront Promenade', 'sports', 21, 20, 500],
  ['HAM-007', 'Hamlet, Reimagined', 'Grand Theatre', 'theatre', 8, 55, 150],
  ['COM-008', 'Stand-up Saturday', 'The Laugh Loft', 'theatre', 2, 15, 60],
] as const;

/** Fills an empty database with upcoming demo events so the UI has something to show. */
export function seedDemoEvents(db: Db, now: Date) {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM events').get() as { n: number };
  if (n > 0) return;
  const events = new EventService(db, () => now);
  for (const [code, name, venue, category, days, price, seats] of DEMO) {
    const date = new Date(now.getTime() + days * 86_400_000);
    date.setUTCHours(13, 30, 0, 0);
    events.create({ code, name, venue, category, date: date.toISOString(), price, seats });
  }
}
