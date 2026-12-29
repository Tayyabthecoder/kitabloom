import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app';
import { connectDB } from '../src/config/db';
import { Book } from '../src/models/Book';
import { User } from '../src/models/User';
import * as b2Service from '../src/services/b2Service';

let mongoServer: MongoMemoryServer;
let adminToken: string;
let readerToken: string;

const ORIGINAL_ENV = { ...process.env };

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-1234567890';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-1234567890';

  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

afterAll(async () => {
  process.env = ORIGINAL_ENV;
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  process.env.B2_KEY_ID = 'test-key-id';
  process.env.B2_APPLICATION_KEY = 'test-app-key';
  process.env.B2_BUCKET_NAME = 'kitabloom-test-bucket';
  process.env.B2_ENDPOINT = 'https://s3.us-west-004.backblazeb2.com';
  delete process.env.B2_PUBLIC_BASE_URL;

  await Promise.all([User.deleteMany({}), Book.deleteMany({})]);

  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create([
    {
      name: 'Admin User',
      email: 'admin@kitabloom.org',
      passwordHash,
      role: 'admin',
    },
    {
      name: 'Reader User',
      email: 'reader@kitabloom.org',
      passwordHash,
      role: 'user',
    },
  ]);

  const [adminLogin, readerLogin] = await Promise.all([
    request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@kitabloom.org', password: 'Password123' }),
    request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'reader@kitabloom.org', password: 'Password123' }),
  ]);

  adminToken = adminLogin.body.data.accessToken as string;
  readerToken = readerLogin.body.data.accessToken as string;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Backblaze B2 Storage Integration', () => {
  it('reports B2 configuration status and enforces admin-only access', async () => {
    const readerRes = await request(app)
      .get('/api/v1/admin/storage/status')
      .set('Authorization', `Bearer ${readerToken}`);
    expect(readerRes.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/v1/admin/storage/status')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data).toEqual({
      b2Configured: true,
      bucketName: 'kitabloom-test-bucket',
      endpoint: 'https://s3.us-west-004.backblazeb2.com',
    });
  });

  it('generates presigned B2 PUT URLs and validates MIME types and file size limits', async () => {
    const badMime = await request(app)
      .post('/api/v1/admin/storage/presign-upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'book',
        fileName: 'malware.exe',
        contentType: 'application/x-msdownload',
        fileSizeBytes: 1024,
      });
    expect(badMime.status).toBe(400);

    const tooBigCover = await request(app)
      .post('/api/v1/admin/storage/presign-upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'cover',
        fileName: 'huge-cover.webp',
        contentType: 'image/webp',
        fileSizeBytes: 10 * 1024 * 1024,
      });
    expect(tooBigCover.status).toBe(400);

    const validBookPresign = await request(app)
      .post('/api/v1/admin/storage/presign-upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'book',
        fileName: 'Alice in Wonderland.epub',
        contentType: 'application/epub+zip',
        fileSizeBytes: 850000,
      });
    expect(validBookPresign.status).toBe(200);
    expect(validBookPresign.body.data.objectKey).toMatch(
      /^books\/\d{4}\/[a-f0-9-]+-alice-in-wonderland\.epub$/,
    );
    expect(validBookPresign.body.data.uploadUrl).toContain(
      'https://s3.us-west-004.backblazeb2.com/kitabloom-test-bucket/',
    );
    expect(validBookPresign.body.data.uploadUrl).toContain('X-Amz-Signature=');
    expect(validBookPresign.body.data.requiredHeaders).toEqual({
      'Content-Type': 'application/epub+zip',
    });
  });

  it('creates b2_upload books, resolves signed cover & stream URLs, and cleans up B2 on delete', async () => {
    const invalidKeyRes = await request(app)
      .post('/api/v1/admin/books')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Bad Key Book',
        author: 'Tester',
        format: 'epub',
        sourceType: 'b2_upload',
        storage: {
          fileKey: '../etc/passwd',
        },
      });
    expect(invalidKeyRes.status).toBe(400);

    const createRes = await request(app)
      .post('/api/v1/admin/books')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'The Secret Garden',
        author: 'Frances Hodgson Burnett',
        description: 'Classic English story hosted on Backblaze B2.',
        format: 'epub',
        categories: ['children-young-adult', 'fiction'],
        isKidsSafe: true,
        sourceType: 'b2_upload',
        storage: {
          fileKey: 'books/2026/secret-garden.epub',
          coverKey: 'covers/2026/secret-garden.webp',
          fileSizeBytes: 620000,
        },
      });
    expect(createRes.status).toBe(201);
    const bookId = createRes.body.data._id as string;

    // Catalog list resolves presigned B2 cover URL
    const listRes = await request(app).get('/api/v1/books');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].storage.coverUrl).toContain(
      'https://s3.us-west-004.backblazeb2.com/kitabloom-test-bucket/covers/2026/secret-garden.webp',
    );
    expect(listRes.body.data[0].storage.coverUrl).toContain('X-Amz-Signature=');

    // Preview session returns direct presigned B2 EPUB URL
    const previewRes = await request(app).get(`/api/v1/books/${bookId}/preview-session`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.streamUrl).toContain(
      'https://s3.us-west-004.backblazeb2.com/kitabloom-test-bucket/books/2026/secret-garden.epub',
    );

    // Authenticated read session returns direct presigned B2 EPUB URL & signed cover
    const readRes = await request(app)
      .get(`/api/v1/books/${bookId}/read-session`)
      .set('Authorization', `Bearer ${readerToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.streamUrl).toContain('X-Amz-Signature=');
    expect(readRes.body.data.book.storage.coverUrl).toContain('X-Amz-Signature=');

    // Fallback proxy route redirects to presigned B2 URL
    const redirectRes = await request(app).get(`/api/v1/books/${bookId}/file.epub`);
    expect(redirectRes.status).toBe(302);
    expect(redirectRes.headers.location).toContain('books/2026/secret-garden.epub');

    // Delete book triggers B2 cleanup for both fileKey and coverKey
    const deleteSpy = vi.spyOn(b2Service, 'deleteB2Object').mockResolvedValue();
    const delRes = await request(app)
      .delete(`/api/v1/admin/books/${bookId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(deleteSpy).toHaveBeenCalledWith('books/2026/secret-garden.epub');
    expect(deleteSpy).toHaveBeenCalledWith('covers/2026/secret-garden.webp');
  });

  it('normalizes B2_ENDPOINT without https:// protocol and derives region automatically', async () => {
    process.env.B2_ENDPOINT = 's3.eu-central-003.backblazeb2.com';
    delete process.env.B2_REGION;

    const res = await request(app)
      .post('/api/v1/admin/storage/presign-upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'book',
        fileName: 'Sample Manual.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 512000,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.uploadUrl).toContain(
      'https://s3.eu-central-003.backblazeb2.com/kitabloom-test-bucket/',
    );
  });
});
