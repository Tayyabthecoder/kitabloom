import { OAuth2Client } from 'google-auth-library';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app';
import { connectDB } from '../src/config/db';
import { Book } from '../src/models/Book';
import { User } from '../src/models/User';
import { seedDatabase } from '../src/scripts/seedAdmin';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-1234567890';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-1234567890';
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';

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
  await Promise.all([User.deleteMany({}), Book.deleteMany({})]);
  vi.restoreAllMocks();
});

describe('Phase 1 API — Health, Auth & Catalog', () => {
  it('GET /api/v1/health returns success envelope', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  it('registers, logs in, refreshes (cookie & mobile), updates preferences, and logs out', async () => {
    // 1. Register
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Ayesha Reader',
      email: 'ayesha@example.com',
      password: 'Password123',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.accessToken).toBeTruthy();
    expect(regRes.body.data.user.email).toBe('ayesha@example.com');
    expect(regRes.body.data.user.passwordHash).toBeUndefined();

    const regCookies = regRes.headers['set-cookie'];
    expect(regCookies).toBeDefined();

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Ayesha 2',
      email: 'ayesha@example.com',
      password: 'Password123',
    });
    expect(dupRes.status).toBe(409);

    // 2. Protected /me without token fails
    const unauthMe = await request(app).get('/api/v1/auth/me');
    expect(unauthMe.status).toBe(401);

    // 3. Login as mobile client returns refreshToken in body
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Client-Type', 'mobile')
      .send({
        email: 'ayesha@example.com',
        password: 'Password123',
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.refreshToken).toBeTruthy();
    const mobileRefreshToken = loginRes.body.data.refreshToken as string;
    const accessToken = loginRes.body.data.accessToken as string;

    // 4. GET /me and PATCH /preferences
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.name).toBe('Ayesha Reader');

    const prefRes = await request(app)
      .patch('/api/v1/auth/preferences')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        readerTheme: 'sepia',
        fontSize: 22,
        fontFamily: 'serif',
        lineHeight: 1.9,
      });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.user.preferences).toEqual({
      readerTheme: 'sepia',
      fontSize: 22,
      fontFamily: 'serif',
      lineHeight: 1.9,
    });

    // Rejects non-English font family
    const badFontRes = await request(app)
      .patch('/api/v1/auth/preferences')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ fontFamily: 'nastaliq' });
    expect(badFontRes.status).toBe(400);

    // 5. Refresh rotates token and revokes old one
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Client-Type', 'mobile')
      .send({ refreshToken: mobileRefreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    expect(refreshRes.body.data.refreshToken).toBeTruthy();

    // Reuse old refresh token -> rejected
    const reusedRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: mobileRefreshToken });
    expect(reusedRes.status).toBe(401);

    // 6. Logout revokes current refresh token
    const rotatedRefresh = refreshRes.body.data.refreshToken as string;
    const newAccess = refreshRes.body.data.accessToken as string;
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${newAccess}`);
    expect(logoutRes.status).toBe(200);

    const postLogoutRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotatedRefresh });
    expect(postLogoutRefresh.status).toBe(401);
  });

  it('authenticates via Google ID token (POST /api/v1/auth/google)', async () => {
    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
      getPayload: () => ({
        sub: 'google-uid-9988',
        email: 'bilal.google@example.com',
        name: 'Bilal Ahmad',
        aud: 'test-google-client-id',
        iss: 'https://accounts.google.com',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    } as never);

    const res = await request(app).post('/api/v1/auth/google').send({
      idToken: 'mock-google-id-token',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('bilal.google@example.com');
    expect(res.body.data.user.authProvider).toBe('google');
    expect(res.body.data.accessToken).toBeTruthy();
  });

  it('seeds admin & English books and serves catalog search, filters, shelves, and detail', async () => {
    const seedResult = await seedDatabase();
    expect(seedResult.booksSeeded).toBe(8);

    // Add a draft book that must remain hidden from public catalog
    await Book.create({
      title: 'Unpublished Draft Book',
      slug: 'unpublished-draft-book',
      author: 'Hidden Author',
      language: 'en',
      textDirection: 'ltr',
      format: 'pdf',
      sourceType: 'direct_url',
      status: 'draft',
    });

    // 1. All published books (English only)
    const listRes = await request(app).get('/api/v1/books');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(8);
    expect(listRes.body.meta.total).toBe(8);
    expect(
      listRes.body.data.every(
        (b: { language: string; textDirection: string }) =>
          b.language === 'en' && b.textDirection === 'ltr',
      ),
    ).toBe(true);

    // 2. Non-English language filter and unknown category filter are rejected
    const urRes = await request(app).get('/api/v1/books?language=ur');
    expect(urRes.status).toBe(400);

    const badCatRes = await request(app).get('/api/v1/books?category=invalid-category');
    expect(badCatRes.status).toBe(400);

    // 2b. Filter by canonical category slug
    const sciFiRes = await request(app).get('/api/v1/books?category=science-fiction-fantasy');
    expect(sciFiRes.status).toBe(200);
    expect(sciFiRes.body.data.length).toBeGreaterThan(0);

    // 3. Filter Kids Safe
    const kidsRes = await request(app).get('/api/v1/books?isKidsSafe=true');
    expect(kidsRes.status).toBe(200);
    expect(kidsRes.body.data.every((b: { isKidsSafe: boolean }) => b.isKidsSafe)).toBe(true);

    // 4. Smart search by partial title / author / tag
    const searchRes = await request(app).get('/api/v1/books?q=Austen');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].slug).toBe('pride-and-prejudice');

    // 5. Shelves endpoint (no studyHub or urduClassics)
    const shelvesRes = await request(app).get('/api/v1/books/shelves');
    expect(shelvesRes.status).toBe(200);
    expect(shelvesRes.body.data.trending.length).toBeGreaterThan(0);
    expect(shelvesRes.body.data.kidsCorner.length).toBeGreaterThan(0);
    expect(shelvesRes.body.data.recentlyAdded.length).toBeGreaterThan(0);
    expect(shelvesRes.body.data.studyHub).toBeUndefined();
    expect(shelvesRes.body.data.urduClassics).toBeUndefined();

    // 5b. Categories summary endpoint
    const categoriesRes = await request(app).get('/api/v1/books/categories');
    expect(categoriesRes.status).toBe(200);
    expect(categoriesRes.body.data).toHaveLength(14);
    const fictionCat = categoriesRes.body.data.find(
      (c: { value: string; count: number }) => c.value === 'fiction',
    );
    expect(fictionCat?.count).toBeGreaterThanOrEqual(3);

    // 6. Get book by slug and by ID (includes readable externalFileUrl & coverUrl)
    const bySlug = await request(app).get('/api/v1/books/pride-and-prejudice');
    expect(bySlug.status).toBe(200);
    expect(bySlug.body.data.language).toBe('en');
    expect(bySlug.body.data.externalSource.externalFileUrl).toContain('gutenberg.org');
    expect(bySlug.body.data.storage.coverUrl).toContain('gutenberg.org');

    const bookId = bySlug.body.data._id as string;
    const byId = await request(app).get(`/api/v1/books/${bookId}`);
    expect(byId.status).toBe(200);
    expect(byId.body.data.slug).toBe('pride-and-prejudice');

    // Draft book returns 404
    const draftRes = await request(app).get('/api/v1/books/unpublished-draft-book');
    expect(draftRes.status).toBe(404);
  });
});
