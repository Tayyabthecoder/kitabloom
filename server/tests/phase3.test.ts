import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app';
import { connectDB } from '../src/config/db';
import { Book } from '../src/models/Book';
import { BookReport } from '../src/models/BookReport';
import { User } from '../src/models/User';
import * as publicDomainService from '../src/services/publicDomainService';

let mongoServer: MongoMemoryServer;
let adminToken: string;
let readerToken: string;
let readerId: string;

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
  await Promise.all([User.deleteMany({}), Book.deleteMany({}), BookReport.deleteMany({})]);
  vi.restoreAllMocks();

  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create({
    name: 'Admin User',
    email: 'admin@kitabloom.org',
    passwordHash,
    role: 'admin',
  });
  const reader = await User.create({
    name: 'Reader User',
    email: 'reader@kitabloom.org',
    passwordHash,
    role: 'user',
  });
  readerId = reader._id.toString();

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@kitabloom.org', password: 'Password123' });
  adminToken = adminLogin.body.data.accessToken as string;

  const readerLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'reader@kitabloom.org', password: 'Password123' });
  readerToken = readerLogin.body.data.accessToken as string;
});

describe('Phase 3 API — Admin Book CRUD, Duplicate Check, Import & Moderation', () => {
  it('enforces admin-only RBAC on /api/v1/admin/* routes', async () => {
    const unauth = await request(app).get('/api/v1/admin/stats');
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${readerToken}`);
    expect(forbidden.status).toBe(403);

    const allowed = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.success).toBe(true);
  });

  it('detects duplicates, creates, updates, and deletes English books with direct URLs', async () => {
    // Removed presign endpoint returns 404
    const presignRes = await request(app)
      .post('/api/v1/admin/uploads/presign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'pdf',
        fileName: 'sample.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 2500000,
      });
    expect(presignRes.status).toBe(404);

    // Non-English language rejected
    const nonEnglishRes = await request(app)
      .post('/api/v1/admin/books')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Non-English Book',
        author: 'Some Author',
        language: 'ur',
        format: 'pdf',
      });
    expect(nonEnglishRes.status).toBe(400);

    // Create English LTR book
    const createRes = await request(app)
      .post('/api/v1/admin/books')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'The Great Gatsby',
        author: 'F. Scott Fitzgerald',
        description: 'A classic American novel of the Jazz Age.',
        language: 'en',
        format: 'pdf',
        categories: ['fiction', 'arts-literature-poetry'],
        tags: ['american-literature', 'classics'],
        isKidsSafe: false,
        sourceType: 'direct_url',
        storage: {
          fileUrl: 'https://example.com/books/great-gatsby.pdf',
          coverUrl: 'https://example.com/covers/great-gatsby.webp',
          fileSizeBytes: 2500000,
        },
        pageCount: 218,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.language).toBe('en');
    expect(createRes.body.data.textDirection).toBe('ltr');
    const bookId = createRes.body.data._id as string;

    // Duplicate check catches matching normalized title + author
    const dupRes = await request(app)
      .get('/api/v1/admin/books/check-duplicate')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({
        title: '  the   great gatsby ',
        author: 'f. scott   fitzgerald',
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.isDuplicate).toBe(true);
    expect(dupRes.body.data.matches).toHaveLength(1);

    // Update status to draft
    const patchRes = await request(app)
      .patch(`/api/v1/admin/books/${bookId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'draft' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('draft');

    // Delete cleans up DB record
    const delRes = await request(app)
      .delete(`/api/v1/admin/books/${bookId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
  });

  it('searches and commits public domain imports and moderates reports', async () => {
    vi.spyOn(publicDomainService, 'searchPublicDomainCatalog').mockResolvedValue([
      {
        provider: 'gutendex',
        externalId: '1342',
        title: 'Pride and Prejudice',
        author: 'Austen, Jane',
        description: 'Classic English novel',
        language: 'en',
        textDirection: 'ltr',
        format: 'epub',
        categories: ['fiction', 'arts-literature-poetry'],
        tags: ['public-domain', 'romance'],
        coverUrl: 'https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg',
        externalFileUrl: 'https://www.gutenberg.org/ebooks/1342.epub.images',
        hasDirectReadableFile: true,
      },
    ]);

    const searchRes = await request(app)
      .get('/api/v1/admin/import/search?q=Pride&provider=gutendex')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);

    const commitRes = await request(app)
      .post('/api/v1/admin/import/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        provider: 'gutendex',
        externalId: '1342',
        title: 'Pride and Prejudice',
        author: 'Jane Austen',
        description: 'Classic English novel',
        language: 'en',
        format: 'epub',
        coverUrl: 'https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg',
        externalFileUrl: 'https://www.gutenberg.org/ebooks/1342.epub.images',
      });

    expect(commitRes.status).toBe(201);
    const importedBookId = commitRes.body.data.book._id as string;

    // Duplicate external import blocked
    const dupImport = await request(app)
      .post('/api/v1/admin/import/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        provider: 'gutendex',
        externalId: '1342',
        title: 'Pride and Prejudice',
        author: 'Jane Austen',
      });
    expect(dupImport.status).toBe(409);

    // Report queue moderation
    const report = await BookReport.create({
      bookId: importedBookId,
      reportedBy: readerId,
      reason: 'wrong_metadata',
      details: 'Please update synopsis',
    });

    const listReports = await request(app)
      .get('/api/v1/admin/reports?status=open')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listReports.status).toBe(200);
    expect(listReports.body.data).toHaveLength(1);

    const resolveRes = await request(app)
      .patch(`/api/v1/admin/reports/${report._id.toString()}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        resolutionNote: 'Synopsis updated',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('resolved');
  });
});
