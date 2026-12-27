import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Request, Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { ensureDbConnection } from './middleware/dbMiddleware';
import { errorHandler } from './middleware/errorHandler';
import v1Routes from './routes/v1';

const app = express();

// Trust Vercel / reverse-proxy X-Forwarded-For headers for accurate rate limiting
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get('/api/v1/health', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'kitabloom-api',
      environment: env.nodeEnv,
      timestamp: new Date().toISOString(),
    },
    message: 'Kitabloom API is healthy',
  });
});

app.use('/api/v1', ensureDbConnection, v1Routes);

app.use('/api/v1/*', (_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    data: null,
    message: 'API route not found',
  });
});

app.use(errorHandler);

export default app;
