import { createApp } from './app';
import { openDb } from './db';
import { ensureAdmin, seedDemoEvents } from './bootstrap';
import { resolveConfig } from './config';

const config = resolveConfig(process.env);
config.warnings.forEach((w) => console.warn(w));

const db = openDb(config.dbPath);
ensureAdmin(db, config.adminEmail, config.adminPassword);
if (config.seedDemo) seedDemoEvents(db, new Date());

createApp({ db, jwtSecret: config.jwtSecret }).listen(config.port, () => {
  console.log(`Event booking API listening on http://localhost:${config.port}`);
});
