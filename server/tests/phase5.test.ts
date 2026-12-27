import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { connectDB } from '../src/config/db';
import { Book } from '../src/models/Book';
import { BookReport } from '../src/models/BookReport';
import { Review } from '../src/models/Review';
import { User } from '../src/models/User';

let mongoServer: MongoMemoryServer;
let tokenA: string;
let tokenB: string;
let bookId: string;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-1234567890';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-1234567890';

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
  await Promise.all([
    User.deleteMany({}),
    Book.deleteMany({}),
    Review.deleteMany({}),
    BookReport.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create([
    { name: 'Reader A', email: 'a@kitabloom.org', passwordHash, role: 'user' },
    { name: 'Reader B', email: 'b@kitabloom.org', passwordHash, role: 'user' },
  ]);

  const [loginA, loginB] = await Promise.all([
    request(app).post('/api/v1/auth/login').send({ email: 'a@kitabloom.org', password: 'Password123' }),
    request(app).post('/api/v1/auth/login').send({ email: 'b@kitabloom.org', password: 'Password123' }),
  ]);

  tokenA = loginA.body.data.accessToken as string;
  tokenB = loginB.body.data.accessToken as string;

  const book = await Book.create({
    title: 'Test Literary Book',
    slug: 'test-literary-book',
    author: 'Test Author',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    sourceType: 'direct_url',
    status: 'published',
  });
  bookId = book._id.toString();
});

describe('Phase 5 API — Community Reviews & Book Reports', () => {
  it('creates, updates, recalculates averageRating, and deletes reviews', async () => {
    // Reader A rates 5
    const r1 = await request(app)
      .put(`/api/v1/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ rating: 5, comment: 'Wonderful book!' });
    expect(r1.status).toBe(200);
    expect(r1.body.data.stats).toEqual({ averageRating: 5, ratingsCount: 1 });

    // Reader B rates 3 -> average 4.0
    const r2 = await request(app)
      .put(`/api/v1/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ rating: 3, comment: 'Good read' });
    expect(r2.status).toBe(200);
    expect(r2.body.data.stats).toEqual({ averageRating: 4, ratingsCount: 2 });

    // Reader A updates rating to 4 -> average 3.5
    const r1Update = await request(app)
      .put(`/api/v1/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ rating: 4, comment: 'Updated comment' });
    expect(r1Update.body.data.stats).toEqual({ averageRating: 3.5, ratingsCount: 2 });

    // Public list reviews
    const listRes = await request(app).get(`/api/v1/books/${bookId}/reviews`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);
    expect(listRes.body.meta.total).toBe(2);

    // Reader B deletes own review -> average 4.0, count 1
    const delRes = await request(app)
      .delete(`/api/v1/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.stats).toEqual({ averageRating: 4, ratingsCount: 1 });
  });

  it('submits book reports into moderation queue', async () => {
    const unauth = await request(app)
      .post(`/api/v1/books/${bookId}/reports`)
      .send({ reason: 'broken_file' });
    expect(unauth.status).toBe(401);

    const res = await request(app)
      .post(`/api/v1/books/${bookId}/reports`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ reason: 'broken_file', details: 'Page 4 fails to load' });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('open');
    expect(res.body.data.reason).toBe('broken_file');
  });
});
