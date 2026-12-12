import { describe, it, expect } from 'vitest';
import { resolveConfig } from '../src/config';

describe('resolveConfig', () => {
  it('falls back to development defaults', () => {
    const c = resolveConfig({});
    expect(c).toMatchObject({ port: 4000, dbPath: 'tickets.db', adminEmail: 'admin@example.com', seedDemo: true });
    expect(c.warnings.join(' ')).toMatch(/JWT_SECRET/);
  });
  it('reads overrides from the environment', () => {
    const c = resolveConfig({ PORT: '5000', DB_PATH: 'x.db', SEED_DEMO: 'false', JWT_SECRET: 'a-long-enough-secret-value' });
    expect(c).toMatchObject({ port: 5000, dbPath: 'x.db', seedDemo: false, jwtSecret: 'a-long-enough-secret-value' });
    expect(c.warnings).toEqual([]);
  });
  it('refuses to start in production with a missing or weak JWT secret', () => {
    expect(() => resolveConfig({ NODE_ENV: 'production', ADMIN_PASSWORD: 'Str0ng&Unique!' })).toThrow(/JWT_SECRET/);
    expect(() => resolveConfig({ NODE_ENV: 'production', JWT_SECRET: 'short', ADMIN_PASSWORD: 'Str0ng&Unique!' })).toThrow(/JWT_SECRET/);
  });
  it('refuses to start in production with the default admin password', () => {
    expect(() => resolveConfig({ NODE_ENV: 'production', JWT_SECRET: 'a-long-enough-secret-value' })).toThrow(/ADMIN_PASSWORD/);
  });
  it('starts in production when everything is set properly', () => {
    const c = resolveConfig({ NODE_ENV: 'production', JWT_SECRET: 'a-long-enough-secret-value', ADMIN_PASSWORD: 'Str0ng&Unique!' });
    expect(c.jwtSecret).toBe('a-long-enough-secret-value');
  });
});
