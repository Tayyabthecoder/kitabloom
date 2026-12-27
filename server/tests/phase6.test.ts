import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { connectDB } from '../src/config/db';
import { User } from '../src/models/User';

let mongoServer: MongoMemoryServer;
let adminToken: string;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.CLIENT_ORIGIN = 'https://kitabloom.vercel.app';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-1234567890';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-1234567890';
  process.env.R2_SECRET_ACCESS_KEY = 'super-secret-r2-key-never-expose';
  process.env.R2_ACCESS_KEY_ID = 'r2-access-key-never-expose';

  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await User.deleteMany({});
  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create({
    name: 'Admin Security',
    email: 'admin@kitabloom.org',
    passwordHash,
    role: 'admin',
  });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@kitabloom.org', password: 'Password123' });
  adminToken = loginRes.body.data.accessToken as string;
});

describe('Phase 6 — Security Hardening, Headers, CORS & Validation', () => {
  it('sets Helmet security headers and disables x-powered-by', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('X-Forwarded-For', '203.0.113.10');

    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  it('enforces strict CLIENT_ORIGIN CORS allowlist', async () => {
    const allowed = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://kitabloom.vercel.app');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://kitabloom.vercel.app');

    const disallowed = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil-site.example');
    expect(disallowed.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('never leaks passwordHash, refreshTokenHash, or R2 secrets in JSON responses', async () => {
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(meRes.status).toBe(200);
    const meJson = JSON.stringify(meRes.body);
    expect(meJson).not.toContain('passwordHash');
    expect(meJson).not.toContain('refreshTokenHash');

    const statsRes = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(statsRes.status).toBe(200);
    const statsJson = JSON.stringify(statsRes.body);
    expect(statsJson).not.toContain('super-secret-r2-key-never-expose');
    expect(statsJson).not.toContain('r2-access-key-never-expose');
  });

  it('rejects malformed payloads with Zod 400 validation errors', async () => {
    const badReg = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });
    expect(badReg.status).toBe(400);
    expect(badReg.body.success).toBe(false);

    const badQuery = await request(app).get('/api/v1/books?limit=999');
    expect(badQuery.status).toBe(400);
    expect(badQuery.body.success).toBe(false);
  });
});
