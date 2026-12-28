import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { BOOK_CATEGORY_SLUGS, BookCategory } from '../constants/categories';
import { Book } from '../models/Book';
import { User } from '../models/User';

dotenv.config();

const LEGACY_CATEGORY_MAP: Record<string, BookCategory> = {
  fiction: 'fiction',
  classics: 'arts-literature-poetry',
  poetry: 'arts-literature-poetry',
  'urdu-literature': 'arts-literature-poetry',
  literature: 'arts-literature-poetry',
  arts: 'arts-literature-poetry',
  kids: 'children-young-adult',
  stories: 'children-young-adult',
  'self-help': 'psychology-philosophy',
  philosophy: 'psychology-philosophy',
  psychology: 'psychology-philosophy',
  textbooks: 'education-textbooks',
  notes: 'education-textbooks',
  'study-hub': 'education-textbooks',
  education: 'education-textbooks',
  science: 'science-mathematics',
  mathematics: 'science-mathematics',
  technology: 'technology-computer-science',
  'computer-science': 'technology-computer-science',
  history: 'history-politics',
  politics: 'history-politics',
  business: 'business-economics',
  economics: 'business-economics',
  health: 'health-wellness',
  wellness: 'health-wellness',
  religion: 'religion-spirituality',
  spirituality: 'religion-spirituality',
  travel: 'travel-geography',
  geography: 'travel-geography',
  mystery: 'mystery-thriller',
  thriller: 'mystery-thriller',
  'science-fiction': 'science-fiction-fantasy',
  fantasy: 'science-fiction-fantasy',
};

const VALID_CATEGORY_SET = new Set<string>(BOOK_CATEGORY_SLUGS);

function mapCategories(rawCategories: unknown): BookCategory[] {
  if (!Array.isArray(rawCategories)) return ['fiction'];
  const mapped = new Set<BookCategory>();
  for (const item of rawCategories) {
    if (typeof item !== 'string') continue;
    const normalized = item.trim().toLowerCase();
    if (VALID_CATEGORY_SET.has(normalized)) {
      mapped.add(normalized as BookCategory);
    } else if (LEGACY_CATEGORY_MAP[normalized]) {
      mapped.add(LEGACY_CATEGORY_MAP[normalized]);
    }
  }
  return mapped.size > 0 ? Array.from(mapped) : ['fiction'];
}

export interface MigrationSummary {
  archivedNonEnglishBooks: number;
  migratedBooks: number;
  updatedUserPreferences: number;
}

export async function migrateDatabaseToV2(): Promise<MigrationSummary> {
  let archivedNonEnglishBooks = 0;
  let migratedBooks = 0;

  const books = await Book.collection.find({}).toArray();

  for (const raw of books) {
    const updates: Record<string, unknown> = {};
    const unsets: Record<string, string> = {};

    const isNonEnglish = raw.language && raw.language !== 'en';
    if (isNonEnglish) {
      updates.language = 'en';
      updates.textDirection = 'ltr';
      if (raw.status !== 'archived') {
        updates.status = 'archived';
        archivedNonEnglishBooks += 1;
      }
    } else if (raw.textDirection !== 'ltr') {
      updates.textDirection = 'ltr';
    }

    if (raw.sourceType === 'r2_upload') {
      updates.sourceType = 'direct_url';
    }

    if (raw.storage && typeof raw.storage === 'object') {
      const storage = raw.storage as Record<string, unknown>;
      if ('fileKey' in storage) unsets['storage.fileKey'] = '';
      if ('coverKey' in storage) unsets['storage.coverKey'] = '';
    }

    const nextCategories = mapCategories(raw.categories);
    const prevCategories = Array.isArray(raw.categories) ? raw.categories : [];
    const categoriesChanged =
      nextCategories.length !== prevCategories.length ||
      nextCategories.some((cat, idx) => prevCategories[idx] !== cat);

    if (categoriesChanged) {
      updates.categories = nextCategories;
    }

    if (Object.keys(updates).length > 0 || Object.keys(unsets).length > 0) {
      await Book.collection.updateOne(
        { _id: raw._id },
        {
          ...(Object.keys(updates).length > 0 ? { $set: updates } : {}),
          ...(Object.keys(unsets).length > 0 ? { $unset: unsets } : {}),
        },
      );
      migratedBooks += 1;
    }
  }

  const userUpdateResult = await User.collection.updateMany(
    { 'preferences.fontFamily': 'nastaliq' },
    { $set: { 'preferences.fontFamily': 'serif' } },
  );

  return {
    archivedNonEnglishBooks,
    migratedBooks,
    updatedUserPreferences: userUpdateResult.modifiedCount,
  };
}

if (require.main === module) {
  connectDB()
    .then(() => migrateDatabaseToV2())
    .then((summary) => {
      console.log('[migrateV2] Completed:', summary);
    })
    .catch((err) => {
      console.error('[migrateV2] Failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect();
    });
}
