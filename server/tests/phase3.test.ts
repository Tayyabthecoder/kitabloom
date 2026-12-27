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
import * as r2Service from '../src/services/r2Service';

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

describe('Phase 3 API — R2 Presign, Admin Book CRUD, Duplicate Check, Import & Moderation', () => {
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

  it('generates presigned upload URL, detects duplicates, creates, updates, and deletes book with R2 cleanup', async () => {
    const presignSpy = vi.spyOn(r2Service, 'createPresignedUpload').mockResolvedValue({
      uploadUrl: 'https://example.r2.cloudflarestorage.com/presigned-put',
      objectKey: 'books/2026/12/urdu-poetry-abc123.pdf',
    });
    const deleteSpy = vi.spyOn(r2Service, 'deleteR2Objects').mockResolvedValue(2);

    const presignRes = await request(app)
      .post('/api/v1/admin/uploads/presign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'pdf',
        fileName: 'urdu-poetry.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 2500000,
      });

    expect(presignRes.status).toBe(200);
    expect(presignRes.body.data.objectKey).toBe('books/2026/12/urdu-poetry-abc123.pdf');
    expect(presignSpy).toHaveBeenCalledTimes(1);

    // Create Urdu RTL book
    const createRes = await request(app)
      .post('/api/v1/admin/books')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'بانگِ درا (Bang-e-Dra)',
        author: 'Allama Muhammad Iqbal',
        description: 'Iqbal iconic Urdu poetry collection.',
        language: 'ur',
        format: 'pdf',
        categories: ['urdu-literature', 'poetry'],
        tags: ['iqbal', 'urdu'],
        isKidsSafe: true,
        sourceType: 'r2_upload',
        storage: {
          fileKey: 'books/2026/12/urdu-poetry-abc123.pdf',
          coverKey: 'covers/2026/12/bang-e-dra.webp',
          fileSizeBytes: 2500000,
        },
        pageCount: 310,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.textDirection).toBe('rtl');
    const bookId = createRes.body.data._id as string;

    // Duplicate check catches matching normalized title + author
    const dupRes = await request(app)
      .get('/api/v1/admin/books/check-duplicate')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({
        title: '  بانگِ درا (bang-e-dra) ',
        author: 'allama   muhammad iqbal',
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

    // Delete cleans up DB + R2 objects
    const delRes = await request(app)
      .delete(`/api/v1/admin/books/${bookId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(deleteSpy).toHaveBeenCalledWith([
      'books/2026/12/urdu-poetry-abc123.pdf',
      'covers/2026/12/bang-e-dra.webp',
    ]);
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
        categories: ['fiction', 'classics'],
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
        mirrorToR2: false,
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
