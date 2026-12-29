import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Book } from '../models/Book';
import { UserLibraryEntry } from '../models/UserLibraryEntry';
import { resolveBookCoverInObject } from '../services/b2Service';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

export const getLibraryQuerySchema = z.object({
  shelf: z.enum(['currently_reading', 'want_to_read', 'favorites', 'completed']).optional(),
});

export const upsertLibraryShelfSchema = z.object({
  shelf: z.enum(['currently_reading', 'want_to_read', 'favorites', 'completed']).optional(),
  isFavorite: z.boolean().optional(),
});

export const updateProgressSchema = z.object({
  percentage: z.number().min(0).max(100),
  pdfPage: z.number().int().min(1).optional(),
  epubCfi: z.string().max(500).optional(),
});

async function assertPublishedBookExists(bookId: string): Promise<mongoose.Types.ObjectId> {
  if (!mongoose.isValidObjectId(bookId)) {
    throw new AppError(400, 'Invalid book ID');
  }
  const exists = await Book.exists({ _id: bookId, status: 'published' });
  if (!exists) {
    throw new AppError(404, 'Book not found');
  }
  return new mongoose.Types.ObjectId(bookId);
}

export async function getUserLibrary(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { shelf } = req.query as z.infer<typeof getLibraryQuerySchema>;

    const filter: Record<string, unknown> = { userId };
    if (shelf === 'favorites') {
      filter.$or = [{ shelf: 'favorites' }, { isFavorite: true }];
    } else if (shelf) {
      filter.shelf = shelf;
    }

    const entries = await UserLibraryEntry.find(filter)
      .populate('bookId')
      .sort({ 'progress.lastReadAt': -1, updatedAt: -1 })
      .lean();

    const validEntries = entries.filter((entry) => Boolean(entry.bookId));
    const resolvedEntries = await Promise.all(
      validEntries.map(async (entry) => {
        if (entry.bookId && typeof entry.bookId === 'object' && 'storage' in entry.bookId) {
          return {
            ...entry,
            bookId: await resolveBookCoverInObject(
              entry.bookId as { storage?: { coverKey?: string; coverUrl?: string } },
            ),
          };
        }
        return entry;
      }),
    );
    sendSuccess(res, resolvedEntries);
  } catch (err) {
    next(err);
  }
}

export async function upsertLibraryEntry(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const bookObjId = await assertPublishedBookExists(req.params.bookId);
    const body = req.body as z.infer<typeof upsertLibraryShelfSchema>;

    const updateSet: Record<string, unknown> = {};
    if (body.shelf !== undefined) {
      updateSet.shelf = body.shelf;
      if (body.shelf === 'favorites' && body.isFavorite === undefined) {
        updateSet.isFavorite = true;
      }
    }
    if (body.isFavorite !== undefined) {
      updateSet.isFavorite = body.isFavorite;
    }

    const entry = await UserLibraryEntry.findOneAndUpdate(
      { userId, bookId: bookObjId },
      {
        $set: updateSet,
        $setOnInsert: {
          userId,
          bookId: bookObjId,
          ...(body.shelf === undefined ? { shelf: 'want_to_read' } : {}),
        },
      },
      { upsert: true, new: true },
    )
      .populate('bookId')
      .lean();

    const resolvedEntry =
      entry && entry.bookId && typeof entry.bookId === 'object' && 'storage' in entry.bookId
        ? {
            ...entry,
            bookId: await resolveBookCoverInObject(
              entry.bookId as { storage?: { coverKey?: string; coverUrl?: string } },
            ),
          }
        : entry;

    sendSuccess(res, resolvedEntry, 'Library updated');
  } catch (err) {
    next(err);
  }
}

export async function updateReadingProgress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const bookObjId = await assertPublishedBookExists(req.params.bookId);
    const { percentage, pdfPage, epubCfi } = req.body as z.infer<typeof updateProgressSchema>;

    const existing = await UserLibraryEntry.findOne({ userId, bookId: bookObjId });
    const nextShelf =
      percentage >= 99
        ? 'completed'
        : existing?.shelf === 'completed'
          ? 'completed'
          : 'currently_reading';

    const updateFields: Record<string, unknown> = {
      shelf: nextShelf,
      'progress.percentage': Math.round(percentage * 10) / 10,
      'progress.lastReadAt': new Date(),
    };
    if (pdfPage !== undefined) updateFields['progress.pdfPage'] = pdfPage;
    if (epubCfi !== undefined) updateFields['progress.epubCfi'] = epubCfi;

    const entry = await UserLibraryEntry.findOneAndUpdate(
      { userId, bookId: bookObjId },
      {
        $set: updateFields,
        $setOnInsert: { userId, bookId: bookObjId },
      },
      { upsert: true, new: true },
    );

    sendSuccess(res, entry, 'Reading progress saved');
  } catch (err) {
    next(err);
  }
}
