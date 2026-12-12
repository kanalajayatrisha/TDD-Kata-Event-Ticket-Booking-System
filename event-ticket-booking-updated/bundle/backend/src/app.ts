import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import type { Db } from './db';
import { AuthService, requireAdmin, requireAuth } from './auth';
import { EventService } from './eventService';
import { BookingService } from './bookingService';
import { StatsService } from './statsService';
import { forbidden, HttpError } from './errors';

export interface AppDeps {
  db: Db;
  /** Injectable clock so "event already started" rules are testable. */
  now?: () => Date;
  jwtSecret: string;
}

export function createApp({ db, now = () => new Date(), jwtSecret }: AppDeps) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const auth = new AuthService(db, jwtSecret);
  const api = express.Router();

  api.post('/auth/register', (req, res) => res.status(201).json(auth.register(req.body ?? {})));
  api.post('/auth/login', (req, res) => res.json(auth.login(req.body ?? {})));

  const events = new EventService(db, now);
  const bookings = new BookingService(db, events, now);
  const stats = new StatsService(db, now);
  const authed = requireAuth(auth);
  const id = (req: Request) => Number(req.params.id);
  api.get('/auth/me', authed, (req, res) => res.json(req.user));
  api.get('/events/search', authed, (req, res) => {
    const query = req.query as Record<string, string>;
    const includePast = query.includePast === 'true';
    if (includePast && req.user!.role !== 'admin') throw forbidden('Only admins can list past events');
    res.json(events.search({ ...query, includePast }));
  });
  api.get('/admin/stats', authed, requireAdmin, (_req, res) => res.json(stats.summary()));
  api.get('/events', authed, (_req, res) => res.json(events.search()));
  api.post('/events', authed, requireAdmin, (req, res) => res.status(201).json(events.create(req.body ?? {})));
  api.put('/events/:id', authed, requireAdmin, (req, res) => res.json(events.update(id(req), req.body ?? {})));
  api.delete('/events/:id', authed, requireAdmin, (req, res) => { events.remove(id(req)); res.status(204).end(); });
  api.post('/events/:id/add-seats', authed, requireAdmin, (req, res) => res.json(events.addSeats(id(req), req.body?.seats)));
  api.post('/events/:id/book', authed, (req, res) => res.status(201).json(bookings.book(req.user!.id, id(req), req.body ?? {})));
  api.get('/bookings/me', authed, (req, res) => res.json(bookings.forUser(req.user!.id)));
  api.post('/bookings/:id/cancel', authed, (req, res) => res.json(bookings.cancel(req.user!.id, id(req))));
  app.use('/api', api);

  app.use((_req, _res, next) => next(new HttpError(404, 'Route not found')));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ error: 'Malformed JSON body' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on our side' });
  });
  return app;
}
