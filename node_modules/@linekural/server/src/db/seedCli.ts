import { createDatabase } from './database.js';
import { seedDatabase } from './seed.js';
import { logger } from '../lib/logger.js';

const db = createDatabase();
seedDatabase(db);
logger.info('LineKural SQLite database seeded successfully.');
db.close();
