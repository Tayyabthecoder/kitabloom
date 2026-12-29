import { NextFunction, Request, Response } from 'express';
import mongoose, { FilterQuery, SortOrder } from 'mongoose';
import { z } from 'zod';
import { BOOK_CATEGORIES, BOOK_CATEGORY_SLUGS } from '../constants/categories';
import { Book, IBook } from '../models/Book';
import { resolveBookCoverInObject, resolveBookCoversInList } from '../services/b2Service';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

export const listBooksQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  language: z.enum(['en']).optional(),
  category: z.enum(BOOK_CATEGORY_SLUGS).optional(),
  format: z.enum(['pdf', 'epub']).optional(),
  sourceType: z.enum(['direct_url', 'public_domain', 'b2_upload']).optional(),
  isKidsSafe: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  ageGroup: z.enum(['all', '3-5', '6-8', '9-12', 'teen', 'adult']).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['popular', 'newest', 'top_rated']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listBooks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = req.query as unknown as z.infer<typeof listBooksQuerySchema>;

    const filter: FilterQuery<IBook> = {
      status: 'published',
    };

    if (query.q) {
      const regex = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ title: regex }, { author: regex }, { tags: regex }];
    }

    if (query.language) filter.language = query.language;
    if (query.category) filter.categories = query.category;
    if (query.format) filter.format = query.format;
    if (query.sourceType) filter.sourceType = query.sourceType;
    if (query.isKidsSafe !== undefined) filter.isKidsSafe = query.isKidsSafe;
    if (query.ageGroup) filter.ageGroup = query.ageGroup;
    if (query.minRating !== undefined) {
      filter['stats.averageRating'] = { $gte: query.minRating };
    }

    const sortMap: Record<'popular' | 'newest' | 'top_rated', Record<string, SortOrder>> = {
      popular: { 'stats.readsCount': -1, createdAt: -1 },
      newest: { createdAt: -1 },
      top_rated: { 'stats.averageRating': -1, 'stats.ratingsCount': -1, createdAt: -1 },
    };

    const skip = (query.page - 1) * query.limit;

    const [books, total] = await Promise.all([
      Book.find(filter)
        .sort(sortMap[query.sort])
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Book.countDocuments(filter),
    ]);

    const resolvedBooks = await resolveBookCoversInList(books);

    sendSuccess(res, resolvedBooks, undefined, 200, {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getBookShelves(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const shelfLimit = 8;

    const [trending, kidsCorner, recentlyAdded] = await Promise.all([
      Book.find({ status: 'published' })
        .sort({ 'stats.readsCount': -1, 'stats.averageRating': -1 })
        .limit(shelfLimit)
        .lean(),
      Book.find({ status: 'published', isKidsSafe: true })
        .sort({ 'stats.averageRating': -1, createdAt: -1 })
        .limit(shelfLimit)
        .lean(),
      Book.find({ status: 'published' })
        .sort({ createdAt: -1 })
        .limit(shelfLimit)
        .lean(),
    ]);

    const [resolvedTrending, resolvedKids, resolvedRecent] = await Promise.all([
      resolveBookCoversInList(trending),
      resolveBookCoversInList(kidsCorner),
      resolveBookCoversInList(recentlyAdded),
    ]);

    sendSuccess(res, {
      trending: resolvedTrending,
      kidsCorner: resolvedKids,
      recentlyAdded: resolvedRecent,
    });
  } catch (err) {
    next(err);
  }
}

export async function getCategoryCounts(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const countsAgg = await Book.aggregate<{ _id: string; count: number }>([
      { $match: { status: 'published' } },
      { $unwind: '$categories' },
      { $group: { _id: '$categories', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(countsAgg.map((item) => [item._id, item.count]));
    const categories = BOOK_CATEGORIES.map((cat) => ({
      value: cat.value,
      label: cat.label,
      emoji: cat.emoji,
      count: countMap.get(cat.value) ?? 0,
    }));

    sendSuccess(res, categories);
  } catch (err) {
    next(err);
  }
}

export async function getBookByIdOrSlug(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { idOrSlug } = req.params;
    const condition = mongoose.isValidObjectId(idOrSlug)
      ? { $or: [{ _id: idOrSlug }, { slug: idOrSlug.toLowerCase() }] }
      : { slug: idOrSlug.toLowerCase() };

    const book = await Book.findOne({
      ...condition,
      status: 'published',
    }).lean();

    if (!book) {
      throw new AppError(404, 'Book not found');
    }

    const resolvedBook = await resolveBookCoverInObject(book);
    sendSuccess(res, resolvedBook);
  } catch (err) {
    next(err);
  }
}
