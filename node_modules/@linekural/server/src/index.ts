import { createApp } from './app.js';
import { createDatabase } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { env } from './lib/env.js';
import { logger } from './lib/logger.js';

const db = createDatabase(env.DB_PATH);
seedDatabase(db);

const app = createApp();
app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, db: env.DB_PATH }, 'LineKural API server listening');
});
