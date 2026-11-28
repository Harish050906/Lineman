import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './lib/env.js';
import { logger } from './lib/logger.js';
import { openApiSpec } from './lib/openapi.js';
import { apiRouter } from './routes/apiRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
export function createApp() {
    const app = express();
    app.use(helmet({ contentSecurityPolicy: false }));
    app.use(cors({
        origin: env.CLIENT_ORIGIN.split(',').map((s) => s.trim()),
        credentials: true,
    }));
    app.use(express.json({ limit: '1mb' }));
    if (process.env.NODE_ENV !== 'test') {
        app.use(pinoHttp({ logger }));
        app.use('/api/v1', rateLimit({
            windowMs: 60 * 1000,
            max: 300,
            standardHeaders: true,
            legacyHeaders: false,
        }));
    }
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
    app.use('/api/v1', apiRouter);
    app.use((_req, res) => {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } });
    });
    app.use(errorHandler);
    return app;
}
