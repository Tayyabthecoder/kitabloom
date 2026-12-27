import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Request, Response } from 'express';
import helmet from 'helmet';

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: allowedOrigins,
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
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    },
    message: 'Kitabloom API is healthy',
  });
});

app.use('/api/v1/*', (_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    data: null,
    message: 'API route not found',
  });
});

export default app;
