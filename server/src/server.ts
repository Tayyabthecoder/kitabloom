import dotenv from 'dotenv';
import app from './app';
import { connectDB } from './config/db';
import { env } from './config/env';

dotenv.config();

async function bootstrap(): Promise<void> {
  app.listen(env.port, () => {
    console.log(`[kitabloom-server] listening on http://localhost:${env.port}`);
  });

  if (process.env.MONGODB_URI) {
    try {
      await connectDB();
      console.log('[kitabloom-server] connected to MongoDB');
    } catch (err) {
      console.warn(
        '[kitabloom-server] initial MongoDB connection failed (check Atlas IP whitelist 0.0.0.0/0):',
        err instanceof Error ? err.message : err,
      );
    }
  } else {
    console.warn('[kitabloom-server] MONGODB_URI not set; DB routes will fail until configured');
  }
}

bootstrap();
