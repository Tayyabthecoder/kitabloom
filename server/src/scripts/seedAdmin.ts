import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import slugify from 'slugify';
import { connectDB } from '../config/db';
import { BookCategory } from '../constants/categories';
import { Book, BookFormat, BookLanguage, BookSourceType, AgeGroup } from '../models/Book';
import { User } from '../models/User';

dotenv.config();

interface SeedBookInput {
  title: string;
  author: string;
  description: string;
  language: BookLanguage;
  textDirection: 'ltr';
  format: BookFormat;
  categories: BookCategory[];
  tags: string[];
  isKidsSafe: boolean;
  ageGroup: AgeGroup;
  sourceType: BookSourceType;
  externalSource?: {
    provider: 'gutendex' | 'openlibrary';
    externalId: string;
    externalFileUrl: string;
  };
  storage?: {
    fileUrl?: string;
    coverUrl?: string;
  };
  pageCount: number;
  readsCount: number;
  averageRating: number;
  ratingsCount: number;
  slugOverride?: string;
}

const SAMPLE_BOOKS: SeedBookInput[] = [
  {
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    description:
      'A classic English novel of manners exploring love, reputation, and class in Regency-era England.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['fiction', 'arts-literature-poetry'],
    tags: ['romance', 'literature', 'public-domain', 'tts-ready'],
    isKidsSafe: false,
    ageGroup: 'teen',
    sourceType: 'public_domain',
    externalSource: {
      provider: 'gutendex',
      externalId: '1342',
      externalFileUrl: 'https://www.gutenberg.org/ebooks/1342.epub.images',
    },
    storage: {
      coverUrl: 'https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg',
    },
    pageCount: 320,
    readsCount: 412,
    averageRating: 4.8,
    ratingsCount: 64,
  },
  {
    title: 'Meditations',
    author: 'Marcus Aurelius',
    description:
      'Timeless Stoic reflections on resilience, duty, mindfulness, and self-mastery.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['psychology-philosophy', 'history-politics'],
    tags: ['stoicism', 'philosophy', 'classics'],
    isKidsSafe: false,
    ageGroup: 'adult',
    sourceType: 'public_domain',
    externalSource: {
      provider: 'gutendex',
      externalId: '2680',
      externalFileUrl: 'https://www.gutenberg.org/ebooks/2680.epub.images',
    },
    storage: {
      coverUrl: 'https://www.gutenberg.org/cache/epub/2680/pg2680.cover.medium.jpg',
    },
    pageCount: 190,
    readsCount: 289,
    averageRating: 4.7,
    ratingsCount: 41,
  },
  {
    title: 'Frankenstein',
    author: 'Mary Shelley',
    description:
      'A landmark Gothic science-fiction novel exploring ambition, creation, and human responsibility.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['fiction', 'science-fiction-fantasy'],
    tags: ['gothic', 'sci-fi', 'public-domain', 'tts-ready'],
    isKidsSafe: false,
    ageGroup: 'teen',
    sourceType: 'public_domain',
    externalSource: {
      provider: 'gutendex',
      externalId: '84',
      externalFileUrl: 'https://www.gutenberg.org/ebooks/84.epub.images',
    },
    storage: {
      coverUrl: 'https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg',
    },
    pageCount: 248,
    readsCount: 365,
    averageRating: 4.8,
    ratingsCount: 53,
  },
  {
    title: 'The Adventures of Sherlock Holmes',
    author: 'Arthur Conan Doyle',
    description:
      'Twelve classic detective stories featuring Sherlock Holmes and Dr. Watson in Victorian London.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['fiction', 'mystery-thriller'],
    tags: ['mystery', 'detective', 'public-domain', 'tts-ready'],
    isKidsSafe: true,
    ageGroup: 'teen',
    sourceType: 'public_domain',
    externalSource: {
      provider: 'gutendex',
      externalId: '1661',
      externalFileUrl: 'https://www.gutenberg.org/ebooks/1661.epub.images',
    },
    storage: {
      coverUrl: 'https://www.gutenberg.org/cache/epub/1661/pg1661.cover.medium.jpg',
    },
    pageCount: 307,
    readsCount: 495,
    averageRating: 4.9,
    ratingsCount: 72,
  },
  {
    title: 'The Wealth of Nations',
    author: 'Adam Smith',
    description:
      'Foundational inquiry into economics, markets, division of labor, and the prosperity of nations.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['business-economics', 'history-politics'],
    tags: ['economics', 'business', 'public-domain'],
    isKidsSafe: false,
    ageGroup: 'adult',
    sourceType: 'public_domain',
    externalSource: {
      provider: 'gutendex',
      externalId: '3300',
      externalFileUrl: 'https://www.gutenberg.org/ebooks/3300.epub.images',
    },
    storage: {
      coverUrl: 'https://www.gutenberg.org/cache/epub/3300/pg3300.cover.medium.jpg',
    },
    pageCount: 420,
    readsCount: 278,
    averageRating: 4.6,
    ratingsCount: 35,
  },
  {
    title: 'Relativity: The Special and General Theory',
    author: 'Albert Einstein',
    description:
      'Accessible explanation of special and general relativity written for curious general readers and students.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['science-mathematics', 'education-textbooks'],
    tags: ['physics', 'science', 'relativity', 'public-domain'],
    isKidsSafe: true,
    ageGroup: 'teen',
    sourceType: 'public_domain',
    externalSource: {
      provider: 'gutendex',
      externalId: '5001',
      externalFileUrl: 'https://www.gutenberg.org/ebooks/5001.epub.images',
    },
    storage: {
      coverUrl: 'https://www.gutenberg.org/cache/epub/5001/pg5001.cover.medium.jpg',
    },
    pageCount: 168,
    readsCount: 340,
    averageRating: 4.8,
    ratingsCount: 47,
  },
  {
    title: 'Alice’s Adventures in Wonderland',
    author: 'Lewis Carroll',
    description:
      'Follow Alice down the rabbit hole into a whimsical world of talking creatures and curious riddles.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['children-young-adult', 'science-fiction-fantasy'],
    tags: ['ages-6-8', 'fantasy', 'classics', 'tts-ready'],
    isKidsSafe: true,
    ageGroup: '6-8',
    sourceType: 'public_domain',
    externalSource: {
      provider: 'gutendex',
      externalId: '11',
      externalFileUrl: 'https://www.gutenberg.org/ebooks/11.epub.images',
    },
    storage: {
      coverUrl: 'https://www.gutenberg.org/cache/epub/11/pg11.cover.medium.jpg',
    },
    pageCount: 128,
    readsCount: 410,
    averageRating: 4.8,
    ratingsCount: 59,
  },
  {
    title: 'Around the World in Eighty Days',
    author: 'Jules Verne',
    description:
      'Phileas Fogg’s thrilling race around the globe filled with geography, ingenuity, and adventure.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['travel-geography', 'fiction', 'children-young-adult'],
    tags: ['ages-9-12', 'adventure', 'travel', 'tts-ready'],
    isKidsSafe: true,
    ageGroup: '9-12',
    sourceType: 'public_domain',
    externalSource: {
      provider: 'gutendex',
      externalId: '103',
      externalFileUrl: 'https://www.gutenberg.org/ebooks/103.epub.images',
    },
    storage: {
      coverUrl: 'https://www.gutenberg.org/cache/epub/103/pg103.cover.medium.jpg',
    },
    pageCount: 224,
    readsCount: 315,
    averageRating: 4.7,
    ratingsCount: 38,
  },
];

export async function seedDatabase(): Promise<{
  adminEmail: string;
  booksSeeded: number;
}> {
  const adminEmail = (process.env.ADMIN_SEED_EMAIL || 'admin@kitabloom.org').toLowerCase();
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || 'Admin@12345';
  const adminName = process.env.ADMIN_SEED_NAME || 'Kitabloom Admin';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    admin = await User.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      authProvider: 'local',
      role: 'admin',
    });
  } else if (admin.role !== 'admin') {
    admin.role = 'admin';
    await admin.save();
  }

  let booksSeeded = 0;
  for (const item of SAMPLE_BOOKS) {
    const slug =
      item.slugOverride ||
      slugify(item.title, {
        lower: true,
        strict: true,
      });

    await Book.findOneAndUpdate(
      { slug },
      {
        $setOnInsert: {
          title: item.title,
          slug,
          author: item.author,
          description: item.description,
          language: item.language,
          textDirection: item.textDirection,
          format: item.format,
          categories: item.categories,
          tags: item.tags,
          isKidsSafe: item.isKidsSafe,
          ageGroup: item.ageGroup,
          sourceType: item.sourceType,
          ...(item.externalSource ? { externalSource: item.externalSource } : {}),
          ...(item.storage ? { storage: item.storage } : {}),
          pageCount: item.pageCount,
          status: 'published',
          stats: {
            readsCount: item.readsCount,
            averageRating: item.averageRating,
            ratingsCount: item.ratingsCount,
          },
          uploadedBy: admin._id,
        },
      },
      { upsert: true, new: true },
    );
    booksSeeded += 1;
  }

  return { adminEmail, booksSeeded };
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase())
    .then((result) => {
      console.log(
        `[seedAdmin] Seeded admin (${result.adminEmail}) and ${result.booksSeeded} sample books.`,
      );
    })
    .catch((err) => {
      console.error('[seedAdmin] Seed failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect();
    });
}
