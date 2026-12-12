import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import type { Db } from './db';
import { badRequest, conflict, forbidden, unauthorized } from './errors';

export interface AuthUser { id: number; name: string; email: string; role: 'user' | 'admin' }
declare module 'express-serve-static-core' {
  interface Request { user?: AuthUser }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Registration, login and token handling. */
export class AuthService {
  constructor(private db: Db, private secret: string) {}

  register(input: Record<string, unknown>): AuthUser {
    const name = str(input.name), email = str(input.email).toLowerCase();
    const password = typeof input.password === 'string' ? input.password : '';
    if (!name) throw badRequest('Name is required');
    if (!EMAIL_RE.test(email)) throw badRequest('A valid email is required');
    if (password.length < 8) throw badRequest('Password must be at least 8 characters');
    if (this.db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      throw conflict('That email is already registered');
    }
    const hash = bcrypt.hashSync(password, Number(process.env.BCRYPT_ROUNDS ?? 10));
    // Role is never taken from the request: admins are promoted out of band.
    const info = this.db.prepare("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?, 'user')").run(name, email, hash);
    return { id: Number(info.lastInsertRowid), name, email, role: 'user' };
  }

  login(input: Record<string, unknown>) {
    const email = str(input.email).toLowerCase();
    const password = typeof input.password === 'string' ? input.password : '';
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as (AuthUser & { password_hash: string }) | undefined;
    if (!row || !bcrypt.compareSync(password, row.password_hash)) throw unauthorized('Invalid email or password');
    const user: AuthUser = { id: row.id, name: row.name, email: row.email, role: row.role };
    const token = jwt.sign({ sub: user.id }, this.secret, { expiresIn: '12h' });
    return { token, user };
  }

  /** Resolves a bearer token to a user, or throws 401. */
  verify(token: string): AuthUser {
    try {
      const { sub } = jwt.verify(token, this.secret) as unknown as { sub: number };
      const user = this.db.prepare('SELECT id,name,email,role FROM users WHERE id = ?').get(sub) as AuthUser | undefined;
      if (!user) throw new Error('unknown user');
      return user;
    } catch {
      throw unauthorized('Invalid or expired token');
    }
  }
}

export const requireAuth = (auth: AuthService) => (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) return next(unauthorized());
  try { req.user = auth.verify(header.slice(7)); next(); } catch (e) { next(e); }
};

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) =>
  req.user?.role === 'admin' ? next() : next(forbidden('Admin access required'));
