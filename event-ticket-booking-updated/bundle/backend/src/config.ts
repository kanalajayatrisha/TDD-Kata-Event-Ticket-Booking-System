export interface AppConfig {
  port: number; dbPath: string; jwtSecret: string;
  adminEmail: string; adminPassword: string; seedDemo: boolean;
  /** Non-fatal problems worth printing at start-up. */
  warnings: string[];
}

const DEV_SECRET = 'dev-only-secret';
const DEFAULT_ADMIN_PASSWORD = 'Admin@1234';
const MIN_SECRET_LENGTH = 16;

/**
 * Reads configuration from environment variables. Development gets friendly defaults;
 * production refuses to start with a missing/weak JWT secret or the published admin password,
 * because either would let anyone forge an admin token or log in as admin.
 */
export function resolveConfig(env: Record<string, string | undefined>): AppConfig {
  const production = env.NODE_ENV === 'production';
  const warnings: string[] = [];

  const secret = env.JWT_SECRET;
  if (production && (!secret || secret.length < MIN_SECRET_LENGTH)) {
    throw new Error(`JWT_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters in production`);
  }
  if (!secret) warnings.push('JWT_SECRET is not set; using an insecure development secret.');

  const adminPassword = env.ADMIN_PASSWORD;
  if (production && (!adminPassword || adminPassword === DEFAULT_ADMIN_PASSWORD)) {
    throw new Error('ADMIN_PASSWORD must be set to a non-default value in production');
  }

  return {
    port: Number(env.PORT ?? 4000),
    dbPath: env.DB_PATH ?? 'tickets.db',
    jwtSecret: secret ?? DEV_SECRET,
    adminEmail: env.ADMIN_EMAIL ?? 'admin@example.com',
    adminPassword: adminPassword ?? DEFAULT_ADMIN_PASSWORD,
    seedDemo: env.SEED_DEMO !== 'false',
    warnings,
  };
}
