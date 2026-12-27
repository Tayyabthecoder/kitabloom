import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Book } from '../models/Book';
import { Review } from '../models/Review';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

export const listReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const upsertReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
});

async function recalculateBookRatingStats(bookObjId: mongoose.Types.ObjectId): Promise<{
  averageRating: number;
  ratingsCount: number;
}> {
  const agg = await Review.aggregate<{ avg: number; count: number }>([
    { $match: { bookId: bookObjId } },
    {
      $group: {
        _id: '$bookId',
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  const averageRating = agg[0] ? Math.round(agg[0].avg * 10) / 10 : 0;
  const ratingsCount = agg[0] ? agg[0].count : 0;

  await Book.findByIdAndUpdate(bookObjId, {
    $set: {
      'stats.averageRating': averageRating,
      'stats.ratingsCount': ratingsCount,
    },
  });

  return { averageRating, ratingsCount };
}

async function assertPublishedBookId(bookId: string): Promise<mongoose.Types.ObjectId> {
  if (!mongoose.isValidObjectId(bookId)) {
    throw new AppError(400, 'Invalid book ID');
  }
  const exists = await Book.exists({ _id: bookId, status: 'published' });
  if (!exists) {
    throw new AppError(404, 'Book not found');
  }
  return new mongoose.Types.ObjectId(bookId);
}

export async function listBookReviews(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const bookObjId = await assertPublishedBookId(req.params.bookId);
    const { page, limit } = req.query as unknown as z.infer<typeof listReviewsQuerySchema>;
    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      Review.find({ bookId: bookObjId })
        .populate('userId', 'name')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments({ bookId: bookObjId }),
    ]);

    sendSuccess(res, reviews, undefined, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    next(err);
  }
}

export async function upsertBookReview(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const bookObjId = await assertPublishedBookId(req.params.bookId);
    const { rating, comment } = req.body as z.infer<typeof upsertReviewSchema>;
    const userId = new mongoose.Types.ObjectId(req.user!.id);

    const review = await Review.findOneAndUpdate(
      { userId, bookId: bookObjId },
      {
        $set: {
          rating,
          ...(comment !== undefined ? { comment } : {}),
        },
        $setOnInsert: { userId, bookId: bookObjId },
      },
      { upsert: true, new: true },
    ).populate('userId', 'name');

    const stats = await recalculateBookRatingStats(bookObjId);

    sendSuccess(res, { review, stats }, 'Review saved');
  } catch (err) {
    next(err);
  }
}

export async function deleteOwnBookReview(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const bookObjId = await assertPublishedBookId(req.params.bookId);
    const userId = new mongoose.Types.ObjectId(req.user!.id);

    const deleted = await Review.findOneAndDelete({ userId, bookId: bookObjId });
    if (!deleted) {
      throw new AppError(404, 'Review not found');
    }

    const stats = await recalculateBookRatingStats(bookObjId);
    sendSuccess(res, { stats }, 'Review deleted');
  } catch (err) {
    next(err);
  }
}
