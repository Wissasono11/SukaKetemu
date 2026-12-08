import express, { NextFunction, Request, Response, Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { prisma } from './lib/prisma';
import { openApiSpec, swaggerDocsHtml } from './lib/openapi';
import { csrfOriginCheck, getAllowedOrigins, rateLimit } from './middlewares/auth.middleware';
import authRoutes, {
  backchannelLogoutHandler,
  ssoCallbackHandler,
  ssoLoginHandler,
  widgetSummaryHandler,
} from './routes/auth.routes';
import locationRoutes from './routes/location.routes';
import reportRoutes from './routes/report.routes';
import claimRoutes from './routes/claim.routes';
import analyticsRoutes from './routes/analytics.routes';
import adminRoutes from './routes/admin.routes';
import notificationRoutes from './routes/notification.routes';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      callback(null, getAllowedOrigins().has(origin));
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '4mb' })); // Mengamankan batas payload serverless Vercel (4.5 MB)
app.use(csrfOriginCheck);

// Entry & Callback SSO My-SUKA (sesuai kontrak /sukaketemu/sso-start & /sukaketemu/sso-callback)
app.get(
  '/sukaketemu/sso-start',
  rateLimit({ bucket: 'sso_login', max: 30, windowSec: 60 }),
  ssoLoginHandler
);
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
    console.error('[health] DB check failed:', error);
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: 'Database connection unavailable',
    });
  }
});

apiRouter.use('/auth', authRoutes);
apiRouter.post(
  '/backchannel-logout',
  rateLimit({ bucket: 'backchannel_logout', max: 60, windowSec: 60 }),
  backchannelLogoutHandler
);
apiRouter.get(
  '/widget/summary',
  rateLimit({ bucket: 'widget_summary', max: 60, windowSec: 60 }),
  widgetSummaryHandler
);
apiRouter.use('/locations', locationRoutes);
apiRouter.use('/reports', reportRoutes);
apiRouter.use('/analytics', analyticsRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/notifications', notificationRoutes);
apiRouter.use('/', claimRoutes);

const sendDocsHtml = (_req: Request, res: Response) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com; style-src 'self' 'unsafe-inline' https://unpkg.com; img-src 'self' data: https://unpkg.com;"
  );
  res.type('html').send(swaggerDocsHtml);
};

if (process.env.NODE_ENV !== 'production') {
  apiRouter.get('/openapi.json', (_req: Request, res: Response) => res.json(openApiSpec));
  apiRouter.get('/docs', sendDocsHtml);
}

// Dukung /sukaketemu/api/* (portal satu domain) dan /api/* (proxy rewrite / dev lokal)
app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'sukaketemu-backend',
    health: '/api/health',
  });
});
app.use('/sukaketemu/api', apiRouter);
app.use('/api', apiRouter);
if (process.env.NODE_ENV !== 'production') {
  app.get('/openapi.json', (_req: Request, res: Response) => res.json(openApiSpec));
  app.get('/docs', sendDocsHtml);
}

app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  return res.status(500).json({
    message: 'Terjadi kesalahan internal pada server.',
  });
});

export default app;
