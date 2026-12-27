import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import slugify from 'slugify';
import { connectDB } from '../config/db';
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
  categories: string[];
  tags: string[];
  isKidsSafe: boolean;
  ageGroup: AgeGroup;
  sourceType: BookSourceType;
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
    categories: ['fiction', 'classics'],
    tags: ['romance', 'literature', 'public-domain', 'tts-ready'],
    isKidsSafe: false,
    ageGroup: 'teen',
    sourceType: 'public_domain',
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
    categories: ['self-help', 'philosophy'],
    tags: ['stoicism', 'self-improvement', 'classics'],
    isKidsSafe: false,
    ageGroup: 'adult',
    sourceType: 'public_domain',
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
    categories: ['fiction', 'classics'],
    tags: ['gothic', 'literature', 'public-domain', 'tts-ready'],
    isKidsSafe: false,
    ageGroup: 'teen',
    sourceType: 'public_domain',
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
    format: 'pdf',
    categories: ['fiction', 'classics'],
    tags: ['mystery', 'detective', 'public-domain'],
    isKidsSafe: true,
    ageGroup: 'teen',
    sourceType: 'public_domain',
    pageCount: 307,
    readsCount: 495,
    averageRating: 4.9,
    ratingsCount: 72,
  },
  {
    title: 'The Art of Clear Thinking',
    author: 'Kitabloom Editorial',
    description:
      'Practical essays on critical reasoning, habit formation, and mindful decision making.',
    language: 'en',
    textDirection: 'ltr',
    format: 'pdf',
    categories: ['self-help', 'philosophy'],
    tags: ['habits', 'self-improvement', 'mindfulness'],
    isKidsSafe: false,
    ageGroup: 'adult',
    sourceType: 'direct_url',
    pageCount: 164,
    readsCount: 278,
    averageRating: 4.6,
    ratingsCount: 35,
  },
  {
    title: 'The Little Fox Who Learned to Read',
    author: 'Amina Tariq',
    description:
      'A gentle bedtime adventure about curiosity, sharing books with woodland friends, and the joy of reading.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['kids', 'stories'],
    tags: ['ages-3-5', 'bedtime', 'read-aloud', 'tts-ready'],
    isKidsSafe: true,
    ageGroup: '3-5',
    sourceType: 'direct_url',
    pageCount: 28,
    readsCount: 340,
    averageRating: 4.9,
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
    categories: ['kids', 'classics', 'fiction'],
    tags: ['ages-6-8', 'fantasy', 'classics', 'tts-ready'],
    isKidsSafe: true,
    ageGroup: '6-8',
    sourceType: 'public_domain',
    pageCount: 128,
    readsCount: 410,
    averageRating: 4.8,
    ratingsCount: 59,
  },
  {
    title: 'Treasure Island',
    author: 'Robert Louis Stevenson',
    description:
      'A thrilling tale of pirates, hidden treasure maps, and high-seas adventure for young readers.',
    language: 'en',
    textDirection: 'ltr',
    format: 'epub',
    categories: ['kids', 'classics', 'fiction'],
    tags: ['ages-9-12', 'adventure', 'classics', 'tts-ready'],
    isKidsSafe: true,
    ageGroup: '9-12',
    sourceType: 'public_domain',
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
