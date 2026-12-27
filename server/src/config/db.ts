import dns from 'dns';
import mongoose from 'mongoose';
import { env } from './env';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.__mongooseCache ?? { conn: null, promise: null };
global.__mongooseCache = cached;

function configureLoopbackDnsFallback(): void {
  const servers = dns.getServers();
  const onlyLoopback =
    servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1');
  if (onlyLoopback) {
    // Windows Node c-ares can default to 127.0.0.1 when no local DNS server runs, breaking mongodb+srv://
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

export async function connectDB(uri?: string): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const mongoUri = uri || env.mongodbUri;
    if (mongoUri.startsWith('mongodb+srv://')) {
      configureLoopbackDnsFallback();
    }
    cached.promise = mongoose.connect(mongoUri, {
      bufferCommands: false,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}
