import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { getDatabaseHealth } from './config/database.js';
import { GUIDANCE_DISCLAIMER, KNOWN_LIMITATIONS } from './config/constants.js';
import { errorMiddleware } from './utils/errors.js';
import { getProviderHealth } from './services/gateway/logGateway.js';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import consentRoutes from './routes/consentRoutes.js';
import privacyRoutes from './routes/privacyRoutes.js';
import providerRoutes from './routes/providerRoutes.js';
import companyRoutes from './routes/companyRoutes.js';
import breachRoutes from './routes/breachRoutes.js';
import retentionRoutes from './routes/retentionRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import gatewayCompatRoutes from './routes/gatewayCompatRoutes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: [env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Rate limiting on API routes (generous enough for demo bursts)
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get('/api/health', async (_req, res) => {
    const db = getDatabaseHealth();
    const provider = await getProviderHealth();
    res.json({
      success: true,
      service: 'bharatstack-consent-platform-api',
      timestamp: new Date().toISOString(),
      databases: db,
      providerService: provider,
      disclaimer: GUIDANCE_DISCLAIMER,
      limitations: KNOWN_LIMITATIONS,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/consent', consentRoutes);
  app.use('/api/privacy', privacyRoutes);
  app.use('/api/provider', providerRoutes);
  app.use('/api/company', companyRoutes);
  app.use('/api/breach', breachRoutes);
  app.use('/api/retention', retentionRoutes);
  app.use('/api/audit', auditRoutes);

  // Seed-app compatibility & protected Main Gateway endpoints
  app.use('/api', gatewayCompatRoutes);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'API endpoint not found.' });
  });

  app.use(errorMiddleware);
  return app;
}
