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
  textDirection: 'ltr' | 'rtl';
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
    title: 'دیوانِ غالب (Diwan-e-Ghalib)',
    author: 'Mirza Asadullah Khan Ghalib',
    description:
      'مشہور اردو اور فارسی شاعر مرزا اسد اللہ خان غالب کا مکمل اردو دیوان، نستعلیق اور دائیں سے بائیں (RTL) مطالعے کے لیے۔',
    language: 'ur',
    textDirection: 'rtl',
    format: 'epub',
    categories: ['urdu-literature', 'poetry'],
    tags: ['urdu', 'ghazal', 'classics', 'nastaliq'],
    isKidsSafe: true,
    ageGroup: 'teen',
    sourceType: 'public_domain',
    pageCount: 245,
    readsCount: 530,
    averageRating: 4.9,
    ratingsCount: 88,
    slugOverride: 'diwan-e-ghalib-urdu',
  },
  {
    title: 'کفن اور منتخب افسانے (Selected Urdu Stories)',
    author: 'Munshi Premchand',
    description:
      'منشی پریم چند کے کلاسیکی اردو افسانوں کا مجموعہ، طلباء اور اردو ادب کے شوقین قارئین کے لیے۔',
    language: 'ur',
    textDirection: 'rtl',
    format: 'pdf',
    categories: ['urdu-literature', 'fiction'],
    tags: ['urdu', 'afsana', 'premchand', 'classics'],
    isKidsSafe: false,
    ageGroup: 'teen',
    sourceType: 'r2_upload',
    pageCount: 164,
    readsCount: 310,
    averageRating: 4.6,
    ratingsCount: 35,
    slugOverride: 'kafan-selected-urdu-stories',
  },
  {
    title: 'FSc Physics Part I: Mechanics & Waves Study Notes',
    author: 'Kitabloom Academic Collective',
    description:
      'Structured chapter summaries, derivations, and solved numericals for Grade 11 / FSc Physics students.',
    language: 'en',
    textDirection: 'ltr',
    format: 'pdf',
    categories: ['textbooks', 'study-hub', 'notes'],
    tags: ['fsc', 'physics', 'grade-11', 'exam-prep'],
    isKidsSafe: true,
    ageGroup: 'teen',
    sourceType: 'r2_upload',
    pageCount: 148,
    readsCount: 475,
    averageRating: 4.8,
    ratingsCount: 52,
  },
  {
    title: 'Data Structures & Algorithms — Quick Reference Handbook',
    author: 'Kitabloom Academic Collective',
    description:
      'Visual guide to arrays, trees, graphs, sorting, and Big-O complexity for university CS students.',
    language: 'en',
    textDirection: 'ltr',
    format: 'pdf',
    categories: ['textbooks', 'study-hub'],
    tags: ['computer-science', 'algorithms', 'university', 'notes'],
    isKidsSafe: true,
    ageGroup: 'teen',
    sourceType: 'r2_upload',
    pageCount: 112,
    readsCount: 390,
    averageRating: 4.7,
    ratingsCount: 44,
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
    sourceType: 'r2_upload',
    pageCount: 28,
    readsCount: 340,
    averageRating: 4.9,
    ratingsCount: 47,
  },
  {
    title: 'ننھے تاروں کی کہانیاں (Urdu Kids Bedtime Stories)',
    author: 'سعدیہ خان (Sadia Khan)',
    description:
      'بچوں کے لیے دلچسپ اور سبق آموز اردو کہانیاں، سادہ الفاظ اور خوبصورت اندازِ بیان کے ساتھ۔',
    language: 'ur',
    textDirection: 'rtl',
    format: 'epub',
    categories: ['kids', 'urdu-literature'],
    tags: ['ages-6-8', 'urdu-kids', 'stories', 'tts-ready'],
    isKidsSafe: true,
    ageGroup: '6-8',
    sourceType: 'r2_upload',
    pageCount: 42,
    readsCount: 265,
    averageRating: 4.8,
    ratingsCount: 31,
    slugOverride: 'nanhe-taron-ki-kahaniyan',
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
