import dotenv from 'dotenv';
import path from 'node:path';
dotenv.config();
export const env = {
    PORT: Number(process.env.PORT || 4000),
    JWT_SECRET: process.env.JWT_SECRET || 'linekural-dev-secret-change-in-production',
    DB_PATH: process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'linekural.db'),
    CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};
