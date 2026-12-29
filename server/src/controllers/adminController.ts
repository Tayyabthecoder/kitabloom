import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import mongoose, { FilterQuery } from 'mongoose';
import slugify from 'slugify';
import { z } from 'zod';
import { env } from '../config/env';
import { BOOK_CATEGORY_SLUGS } from '../constants/categories';
import { Annotation } from '../models/Annotation';
import { Book, IBook } from '../models/Book';
import { BookReport } from '../models/BookReport';
import { Review } from '../models/Review';
import { User } from '../models/User';
import { UserLibraryEntry } from '../models/UserLibraryEntry';
import {
  createPresignedUploadUrl,
  deleteB2Object,
  isB2Configured,
  isValidB2ObjectKey,
  resolveBookCoverInObject,
  resolveBookCoversInList,
} from '../services/b2Service';
import { searchPublicDomainCatalog } from '../services/publicDomainService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

export const checkDuplicateQuerySchema = z.object({
  title: z.string().trim().min(1).max(250),
  author: z.string().trim().min(1).max(150),
  provider: z.enum(['gutendex', 'openlibrary']).optional(),
  externalId: z.string().trim().optional(),
  excludeId: z.string().trim().optional(),
});

export const adminListBooksQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createBookSchema = z.object({
  title: z.string().trim().min(1).max(250),
  author: z.string().trim().min(1).max(150),
  description: z.string().trim().max(5000).default(''),
  language: z.enum(['en']).default('en'),
  textDirection: z.enum(['ltr']).default('ltr'),
  format: z.enum(['pdf', 'epub']),
  categories: z.array(z.enum(BOOK_CATEGORY_SLUGS)).default([]),
  tags: z.array(z.string().trim().toLowerCase()).default([]),
  isKidsSafe: z.boolean().default(false),
  ageGroup: z.enum(['all', '3-5', '6-8', '9-12', 'teen', 'adult']).default('all'),
  sourceType: z.enum(['direct_url', 'public_domain', 'b2_upload']).default('direct_url'),
  externalSource: z
    .object({
      provider: z.enum(['gutendex', 'openlibrary']).nullable().default(null),
      externalId: z.string().optional(),
      externalFileUrl: z.string().url().optional(),
    })
    .optional(),
  storage: z
    .object({
      fileKey: z
        .string()
        .trim()
        .refine((val) => isValidB2ObjectKey(val), 'Invalid B2 fileKey')
        .optional(),
      coverKey: z
        .string()
        .trim()
        .refine((val) => isValidB2ObjectKey(val), 'Invalid B2 coverKey')
        .optional(),
      fileUrl: z.string().url().optional(),
      coverUrl: z.string().url().optional(),
      fileSizeBytes: z.number().int().nonnegative().optional(),
    })
    .optional(),
  pageCount: z.number().int().min(1).optional(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
});

export const updateBookSchema = createBookSchema.partial();

export const presignStorageUploadSchema = z.object({
  kind: z.enum(['book', 'cover']),
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(3).max(120),
  fileSizeBytes: z.number().int().positive(),
});

export const importSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  provider: z.enum(['gutendex', 'openlibrary', 'all']).default('gutendex'),
});

export const importCommitSchema = z.object({
  provider: z.enum(['gutendex', 'openlibrary']),
  externalId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(250),
  author: z.string().trim().min(1).max(150),
  description: z.string().trim().max(5000).default(''),
  language: z.enum(['en']).default('en'),
  textDirection: z.enum(['ltr']).default('ltr'),
  format: z.enum(['pdf', 'epub']).default('epub'),
  categories: z.array(z.enum(BOOK_CATEGORY_SLUGS)).default(['arts-literature-poetry']),
  tags: z.array(z.string().trim().toLowerCase()).default(['public-domain']),
  isKidsSafe: z.boolean().default(false),
  ageGroup: z.enum(['all', '3-5', '6-8', '9-12', 'teen', 'adult']).default('all'),
  coverUrl: z.string().url().optional(),
  externalFileUrl: z.string().url().optional(),
  status: z.enum(['draft', 'published']).default('published'),
});

export const listReportsQuerySchema = z.object({
  status: z.enum(['open', 'resolved', 'dismissed']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const updateReportSchema = z.object({
  status: z.enum(['open', 'resolved', 'dismissed']),
  resolutionNote: z.string().trim().max(1000).optional(),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function generateUniqueSlug(title: string): Promise<string> {
  const base =
    slugify(title, { lower: true, strict: true }) ||
    `book-${crypto.randomBytes(3).toString('hex')}`;

  const existing = await Book.findOne({ slug: base }).select('_id').lean();
  if (!existing) return base;
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

export async function getStorageStatus(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    sendSuccess(res, {
      b2Configured: isB2Configured(),
      bucketName: env.b2BucketName || null,
      endpoint: env.b2Endpoint || null,
    });
  } catch (err) {
    next(err);
  }
}

export async function presignStorageUpload(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as z.infer<typeof presignStorageUploadSchema>;
    const result = await createPresignedUploadUrl(body);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getAdminStats(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const [totalBooks, publishedBooks, publicDomainBooks, totalUsers, openReports] =
      await Promise.all([
        Book.countDocuments(),
        Book.countDocuments({ status: 'published' }),
        Book.countDocuments({ sourceType: 'public_domain' }),
        User.countDocuments(),
        BookReport.countDocuments({ status: 'open' }),
      ]);

    sendSuccess(res, {
      totalBooks,
      publishedBooks,
      publicDomainBooks,
      totalUsers,
      openReports,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminListBooks(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as z.infer<typeof adminListBooksQuerySchema>;
    const filter: FilterQuery<IBook> = {};

    if (query.status) filter.status = query.status;
    if (query.q) {
      const regex = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ title: regex }, { author: regex }, { tags: regex }];
    }

    const skip = (query.page - 1) * query.limit;
    const [books, total] = await Promise.all([
      Book.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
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

export async function adminGetBook(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid book ID');
    }

    const book = await Book.findById(id).lean();
    if (!book) {
      throw new AppError(404, 'Book not found');
    }

    const resolvedBook = await resolveBookCoverInObject(book);
    sendSuccess(res, resolvedBook);
  } catch (err) {
    next(err);
  }
}

export async function checkDuplicateBook(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { title, author, provider, externalId, excludeId } = req.query as unknown as z.infer<
      typeof checkDuplicateQuerySchema
    >;

    const normalizedTitle = title.replace(/\s+/g, ' ').trim();
    const normalizedAuthor = author.replace(/\s+/g, ' ').trim();

    const orConditions: FilterQuery<IBook>[] = [
      {
        title: new RegExp(`^${escapeRegex(normalizedTitle)}$`, 'i'),
        author: new RegExp(`^${escapeRegex(normalizedAuthor)}$`, 'i'),
      },
    ];

    if (provider && externalId) {
      orConditions.push({
        'externalSource.provider': provider,
        'externalSource.externalId': externalId,
      });
    }

    const filter: FilterQuery<IBook> = { $or: orConditions };
    if (excludeId && mongoose.isValidObjectId(excludeId)) {
      filter._id = { $ne: excludeId };
    }

    const matches = await Book.find(filter)
      .select('_id title slug author format language status')
      .limit(5)
      .lean();

    sendSuccess(res, {
      isDuplicate: matches.length > 0,
      matches,
    });
  } catch (err) {
    next(err);
  }
}

export async function createBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as z.infer<typeof createBookSchema>;
    const slug = await generateUniqueSlug(body.title);

    const book = await Book.create({
      ...body,
      slug,
      language: 'en',
      textDirection: 'ltr',
      storage: {
        ...body.storage,
      },
      uploadedBy: req.user!.id,
    });

    sendSuccess(res, book, 'Book created successfully', 201);
  } catch (err) {
    next(err);
  }
}

export async function updateBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid book ID');
    }

    const updates = req.body as z.infer<typeof updateBookSchema>;
    const book = await Book.findById(id);
    if (!book) {
      throw new AppError(404, 'Book not found');
    }

    if (updates.title !== undefined) book.title = updates.title;
    if (updates.author !== undefined) book.author = updates.author;
    if (updates.description !== undefined) book.description = updates.description;
    if (updates.language !== undefined) book.language = updates.language;
    if (updates.textDirection !== undefined) book.textDirection = updates.textDirection;
    if (updates.format !== undefined) book.format = updates.format;
    if (updates.categories !== undefined) book.categories = updates.categories;
    if (updates.tags !== undefined) book.tags = updates.tags;
    if (updates.isKidsSafe !== undefined) book.isKidsSafe = updates.isKidsSafe;
    if (updates.ageGroup !== undefined) book.ageGroup = updates.ageGroup;
    if (updates.sourceType !== undefined) book.sourceType = updates.sourceType;
    if (updates.pageCount !== undefined) book.pageCount = updates.pageCount;
    if (updates.status !== undefined) book.status = updates.status;

    const staleKeys: string[] = [];
    if (updates.storage) {
      if (
        updates.storage.fileKey !== undefined &&
        book.storage?.fileKey &&
        book.storage.fileKey !== updates.storage.fileKey
      ) {
        staleKeys.push(book.storage.fileKey);
      }
      if (
        updates.storage.coverKey !== undefined &&
        book.storage?.coverKey &&
        book.storage.coverKey !== updates.storage.coverKey
      ) {
        staleKeys.push(book.storage.coverKey);
      }

      book.storage = {
        ...book.storage,
        ...updates.storage,
      };
    }

    await book.save();
    if (staleKeys.length > 0) {
      await Promise.all(staleKeys.map((key) => deleteB2Object(key)));
    }
    const resolvedBook = await resolveBookCoverInObject(book.toObject());
    sendSuccess(res, resolvedBook, 'Book updated successfully');
  } catch (err) {
    next(err);
  }
}

export async function deleteBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid book ID');
    }

    const book = await Book.findById(id);
    if (!book) {
      throw new AppError(404, 'Book not found');
    }

    const fileKey = book.storage?.fileKey;
    const coverKey = book.storage?.coverKey;

    await Promise.all([
      book.deleteOne(),
      UserLibraryEntry.deleteMany({ bookId: book._id }),
      Annotation.deleteMany({ bookId: book._id }),
      Review.deleteMany({ bookId: book._id }),
      BookReport.deleteMany({ bookId: book._id }),
      deleteB2Object(fileKey),
      deleteB2Object(coverKey),
    ]);

    sendSuccess(res, null, 'Book and associated records deleted');
  } catch (err) {
    next(err);
  }
}

export async function searchPublicDomain(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { q, provider } = req.query as unknown as z.infer<typeof importSearchQuerySchema>;
    const items = await searchPublicDomainCatalog(q, provider);
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
}

export async function commitPublicDomainImport(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as z.infer<typeof importCommitSchema>;

    const existing = await Book.findOne({
      'externalSource.provider': body.provider,
      'externalSource.externalId': body.externalId,
    })
      .select('_id title slug')
      .lean();

    if (existing) {
      throw new AppError(409, `This book is already imported ("${existing.title}")`);
    }

    const slug = await generateUniqueSlug(body.title);

    const book = await Book.create({
      title: body.title,
      slug,
      author: body.author,
      description: body.description,
      language: 'en',
      textDirection: 'ltr',
      format: body.format,
      categories: body.categories,
      tags: body.tags,
      isKidsSafe: body.isKidsSafe,
      ageGroup: body.ageGroup,
      sourceType: 'public_domain',
      externalSource: {
        provider: body.provider,
        externalId: body.externalId,
        externalFileUrl: body.externalFileUrl,
      },
      storage: {
        ...(body.coverUrl ? { coverUrl: body.coverUrl } : {}),
      },
      status: body.status,
      uploadedBy: req.user!.id,
    });

    sendSuccess(res, { book }, 'Public domain book imported to catalog', 201);
  } catch (err) {
    next(err);
  }
}

export async function listReports(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as z.infer<typeof listReportsQuerySchema>;
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;

    const skip = (query.page - 1) * query.limit;
    const [reports, total] = await Promise.all([
      BookReport.find(filter)
        .populate('bookId', 'title slug author format status')
        .populate('reportedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      BookReport.countDocuments(filter),
    ]);

    sendSuccess(res, reports, undefined, 200, {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateReportStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid report ID');
    }

    const { status, resolutionNote } = req.body as z.infer<typeof updateReportSchema>;
    const report = await BookReport.findById(id);
    if (!report) {
      throw new AppError(404, 'Report not found');
    }

    report.status = status;
    report.resolvedBy = new mongoose.Types.ObjectId(req.user!.id);
    if (resolutionNote !== undefined) report.resolutionNote = resolutionNote;

    await report.save();
    sendSuccess(res, report, `Report marked as ${status}`);
  } catch (err) {
    next(err);
  }
}
