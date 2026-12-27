import dotenv from 'dotenv';
import app from './app';
import { connectDB } from './config/db';
import { env } from './config/env';

dotenv.config();

async function bootstrap(): Promise<void> {
  if (process.env.MONGODB_URI) {
    await connectDB();
    console.log('[kitabloom-server] connected to MongoDB');
  } else {
    console.warn('[kitabloom-server] MONGODB_URI not set; DB routes will fail until configured');
  }

  app.listen(env.port, () => {
    console.log(`[kitabloom-server] listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[kitabloom-server] failed to start:', err);
  process.exit(1);
});
