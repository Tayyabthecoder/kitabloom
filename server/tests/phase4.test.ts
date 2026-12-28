import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app';
import { connectDB } from '../src/config/db';
import { Annotation } from '../src/models/Annotation';
import { Book } from '../src/models/Book';
import { User } from '../src/models/User';
import { UserLibraryEntry } from '../src/models/UserLibraryEntry';

let mongoServer: MongoMemoryServer;
let userToken: string;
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
    UserLibraryEntry.deleteMany({}),
    Annotation.deleteMany({}),
  ]);
  vi.restoreAllMocks();

  const passwordHash = await bcrypt.hash('Password123', 10);
  await User.create({
    name: 'Zara Reader',
    email: 'zara@kitabloom.org',
    passwordHash,
    role: 'user',
  });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'zara@kitabloom.org', password: 'Password123' });
  userToken = loginRes.body.data.accessToken as string;

  const book = await Book.create({
    title: 'Pride and Prejudice',
    slug: 'pride-and-prejudice-test',
    author: 'Jane Austen',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    sourceType: 'direct_url',
    storage: {
      fileUrl: 'https://example.com/books/pride-and-prejudice.epub',
    },
    pageCount: 200,
    status: 'published',
  });
  bookId = book._id.toString();
});

describe('Phase 4 API — Reader Sessions, Library Shelves, Progress & Annotations', () => {
  it('returns public preview-session (maxPreviewPages: 2) and requires auth for read-session', async () => {
    const expectedStreamPath = `/api/v1/books/${bookId}/file.epub`;

    const previewRes = await request(app).get(`/api/v1/books/${bookId}/preview-session`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.isPreview).toBe(true);
    expect(previewRes.body.data.maxPreviewPages).toBe(2);
    expect(previewRes.body.data.streamUrl).toBe(expectedStreamPath);

    const unauthRead = await request(app).get(`/api/v1/books/${bookId}/read-session`);
    expect(unauthRead.status).toBe(401);

    const readRes = await request(app)
      .get(`/api/v1/books/${bookId}/read-session`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.isPreview).toBe(false);
    expect(readRes.body.data.streamUrl).toBe(expectedStreamPath);
    expect(readRes.body.data.annotations).toEqual([]);

    const updatedBook = await Book.findById(bookId).lean();
    expect(updatedBook?.stats.readsCount).toBe(1);
  });

  it('streams book bytes via /file.:ext proxy and blocks unsafe SSRF URLs', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('EPUB-CHUNK', {
        status: 206,
        headers: {
          'Content-Type': 'application/epub+zip',
          'Content-Range': 'bytes 0-9/100',
          'Accept-Ranges': 'bytes',
        },
      }),
    );

    const streamRes = await request(app)
      .get(`/api/v1/books/${bookId}/file.epub`)
      .set('Range', 'bytes=0-9');

    expect(streamRes.status).toBe(206);
    expect(streamRes.headers['content-range']).toBe('bytes 0-9/100');
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://example.com/books/pride-and-prejudice.epub',
      expect.objectContaining({
        headers: expect.objectContaining({ Range: 'bytes=0-9' }),
      }),
    );

    const ssrfBook = await Book.create({
      title: 'Unsafe Localhost Book',
      slug: 'unsafe-localhost-book',
      author: 'Test',
      language: 'en',
      textDirection: 'ltr',
      format: 'pdf',
      sourceType: 'direct_url',
      storage: { fileUrl: 'http://127.0.0.1:8080/internal.pdf' },
      status: 'published',
    });

    const blockedRes = await request(app).get(`/api/v1/books/${ssrfBook._id.toString()}/file.pdf`);
    expect(blockedRes.status).toBe(400);
  });

  it('manages library shelves and persists reading progress', async () => {
    // Add to Want to Read
    const shelfRes = await request(app)
      .put(`/api/v1/library/${bookId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ shelf: 'want_to_read', isFavorite: true });

    expect(shelfRes.status).toBe(200);
    expect(shelfRes.body.data.shelf).toBe('want_to_read');
    expect(shelfRes.body.data.isFavorite).toBe(true);

    // Save reading progress -> auto-moves to currently_reading
    const progressRes = await request(app)
      .put(`/api/v1/library/${bookId}/progress`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        percentage: 42.5,
        pdfPage: 85,
        epubCfi: 'epubcfi(/6/4[chap1]!/4/2/1:0)',
      });

    expect(progressRes.status).toBe(200);
    expect(progressRes.body.data.shelf).toBe('currently_reading');
    expect(progressRes.body.data.progress.percentage).toBe(42.5);
    expect(progressRes.body.data.progress.pdfPage).toBe(85);
    expect(progressRes.body.data.progress.epubCfi).toBe('epubcfi(/6/4[chap1]!/4/2/1:0)');

    // List library filtered by shelf
    const listCurrently = await request(app)
      .get('/api/v1/library?shelf=currently_reading')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listCurrently.status).toBe(200);
    expect(listCurrently.body.data).toHaveLength(1);

    const listFavorites = await request(app)
      .get('/api/v1/library?shelf=favorites')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listFavorites.status).toBe(200);
    expect(listFavorites.body.data).toHaveLength(1);
  });

  it('creates, lists, and deletes bookmarks, highlights, and notes', async () => {
    const createBookmark = await request(app)
      .post('/api/v1/annotations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        bookId,
        type: 'bookmark',
        location: { pdfPage: 12 },
      });
    expect(createBookmark.status).toBe(201);

    const createHighlight = await request(app)
      .post('/api/v1/annotations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        bookId,
        type: 'highlight',
        location: { epubCfiRange: 'epubcfi(/6/4!/4/2,/1:0,/1:24)' },
        selectedText: 'It is a truth universally acknowledged.',
        noteText: 'Famous opening line',
        color: 'yellow',
      });
    expect(createHighlight.status).toBe(201);

    const bookAnnotations = await request(app)
      .get(`/api/v1/annotations/${bookId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(bookAnnotations.status).toBe(200);
    expect(bookAnnotations.body.data).toHaveLength(2);

    const allAnnotations = await request(app)
      .get('/api/v1/annotations')
      .set('Authorization', `Bearer ${userToken}`);
    expect(allAnnotations.status).toBe(200);
    expect(allAnnotations.body.data).toHaveLength(2);

    const delRes = await request(app)
      .delete(`/api/v1/annotations/${createBookmark.body.data._id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(delRes.status).toBe(200);

    const afterDelete = await request(app)
      .get(`/api/v1/annotations/${bookId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(afterDelete.body.data).toHaveLength(1);
  });
});
