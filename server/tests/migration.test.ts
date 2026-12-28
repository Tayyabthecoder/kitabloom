import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectDB } from '../src/config/db';
import { Book } from '../src/models/Book';
import { User } from '../src/models/User';
import { migrateDatabaseToV2 } from '../src/scripts/migrateV2';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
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
  await Promise.all([Book.deleteMany({}), User.deleteMany({})]);
});

describe('v2.0 Database Migration Script (migrateV2)', () => {
  it('archives non-English books, converts r2_upload and legacy categories, and resets nastaliq font', async () => {
    const urduInsert = await Book.collection.insertOne({
      title: 'Legacy Urdu Book',
      slug: 'legacy-urdu-book',
      author: 'Legacy Author',
      language: 'ur',
      textDirection: 'rtl',
      format: 'pdf',
      categories: ['urdu-literature', 'classics'],
      sourceType: 'r2_upload',
      storage: {
        fileKey: 'books/2026/legacy.pdf',
        coverKey: 'covers/2026/legacy.jpg',
      },
      status: 'published',
    });

    const englishInsert = await Book.collection.insertOne({
      title: 'Legacy Study Book',
      slug: 'legacy-study-book',
      author: 'Teacher',
      language: 'en',
      textDirection: 'ltr',
      format: 'pdf',
      categories: ['textbooks', 'study-hub', 'self-help'],
      sourceType: 'r2_upload',
      storage: {
        fileKey: 'books/2026/notes.pdf',
      },
      status: 'published',
    });

    const userInsert = await User.collection.insertOne({
      name: 'Legacy Reader',
      email: 'legacy@example.com',
      role: 'user',
      preferences: {
        readerTheme: 'light',
        fontSize: 18,
        fontFamily: 'nastaliq',
        lineHeight: 2.2,
      },
    });

    const summary = await migrateDatabaseToV2();
    expect(summary).toEqual({
      archivedNonEnglishBooks: 1,
      migratedBooks: 2,
      updatedUserPreferences: 1,
    });

    const migratedUrdu = await Book.findById(urduInsert.insertedId).lean();
    expect(migratedUrdu?.status).toBe('archived');
    expect(migratedUrdu?.language).toBe('en');
    expect(migratedUrdu?.textDirection).toBe('ltr');
    expect(migratedUrdu?.sourceType).toBe('direct_url');
    expect(migratedUrdu?.categories).toEqual(['arts-literature-poetry']);
    expect((migratedUrdu?.storage as Record<string, unknown>)?.fileKey).toBeUndefined();

    const migratedEnglish = await Book.findById(englishInsert.insertedId).lean();
    expect(migratedEnglish?.status).toBe('published');
    expect(migratedEnglish?.sourceType).toBe('direct_url');
    expect(migratedEnglish?.categories).toEqual(['education-textbooks', 'psychology-philosophy']);

    const migratedUser = await User.findById(userInsert.insertedId).lean();
    expect(migratedUser?.preferences.fontFamily).toBe('serif');
  });
});
