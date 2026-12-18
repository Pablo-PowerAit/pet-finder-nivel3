import express from 'express';
import path from 'path';
import { config } from './config';
import { errorHandler } from './middleware/errors';
import { router } from './routes';

export const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (config.frontendOrigin && req.header('Origin') === config.frontendOrigin) {
    res.header('Access-Control-Allow-Origin', config.frontendOrigin);
    res.header('Vary', 'Origin');
    res.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  }
  next();
});
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(process.cwd(), 'public')));
app.get('/api/config', (_req, res) => res.json({ mapboxPublicToken: config.mapboxPublicToken }));
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', router);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
app.use(errorHandler);
