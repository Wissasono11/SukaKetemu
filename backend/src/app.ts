import express, { Request, Response, Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { prisma } from './lib/prisma';
import { openApiSpec, swaggerDocsHtml } from './lib/openapi';
import { csrfOriginCheck, rateLimit } from './middlewares/auth.middleware';
import authRoutes, { ssoCallbackHandler } from './routes/auth.routes';
import locationRoutes from './routes/location.routes';
import reportRoutes from './routes/report.routes';
import claimRoutes from './routes/claim.routes';
import analyticsRoutes from './routes/analytics.routes';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: [process.env.FRONTEND_ORIGIN || 'https://mysuka.web.id', 'http://localhost:5173'],
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '4mb' })); // Mengamankan batas payload serverless Vercel (4.5 MB)
app.use(csrfOriginCheck);

// Callback SSO My-SUKA (sesuai kontrak /sukaketemu/sso-callback)
app.get(
  '/sukaketemu/sso-callback',
  rateLimit({ bucket: 'sso_callback', max: 30, windowSec: 60 }),
  ssoCallbackHandler
);

const apiRouter = Router();

apiRouter.get('/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      service: 'sukaketemu-backend',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

apiRouter.use('/auth', authRoutes);
apiRouter.use('/locations', locationRoutes);
apiRouter.use('/reports', reportRoutes);
apiRouter.use('/analytics', analyticsRoutes);
apiRouter.use('/', claimRoutes);

const sendDocsHtml = (_req: Request, res: Response) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com; style-src 'self' 'unsafe-inline' https://unpkg.com; img-src 'self' data: https://unpkg.com;"
  );
  res.type('html').send(swaggerDocsHtml);
};

apiRouter.get('/openapi.json', (_req: Request, res: Response) => res.json(openApiSpec));
apiRouter.get('/docs', sendDocsHtml);

// Dukung /sukaketemu/api/* (portal satu domain) dan /api/* (proxy rewrite / dev lokal)
app.use('/sukaketemu/api', apiRouter);
app.use('/api', apiRouter);
app.get('/openapi.json', (_req: Request, res: Response) => res.json(openApiSpec));
app.get('/docs', sendDocsHtml);

export default app;
