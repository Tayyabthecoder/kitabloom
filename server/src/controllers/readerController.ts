import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Annotation } from '../models/Annotation';
import { Book, IBook } from '../models/Book';
import { UserLibraryEntry } from '../models/UserLibraryEntry';
import { createPresignedReadUrl, isR2Configured } from '../services/r2Service';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

async function findPublishedBook(idOrSlug: string): Promise<IBook> {
  const condition = mongoose.isValidObjectId(idOrSlug)
    ? { $or: [{ _id: idOrSlug }, { slug: idOrSlug.toLowerCase() }] }
    : { slug: idOrSlug.toLowerCase() };

  const book = await Book.findOne({ ...condition, status: 'published' });
  if (!book) {
    throw new AppError(404, 'Book not found');
  }
  return book;
}

async function resolveBookStreamUrl(book: IBook): Promise<string | null> {
  if (book.storage?.fileKey && isR2Configured()) {
    return createPresignedReadUrl(book.storage.fileKey, 900);
  }
  if (book.externalSource?.externalFileUrl) {
    return book.externalSource.externalFileUrl;
  }
  return null;
}

export async function getPreviewSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const book = await findPublishedBook(req.params.id);
    const streamUrl = await resolveBookStreamUrl(book);

    sendSuccess(res, {
      book: book.toObject(),
      streamUrl,
      hasStreamFile: Boolean(streamUrl),
      isPreview: true,
      maxPreviewPages: 2,
    });
  } catch (err) {
    next(err);
  }
}

export async function getReadSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const book = await findPublishedBook(req.params.id);
    const userId = req.user!.id;

    const [streamUrl, libraryEntry, annotations] = await Promise.all([
      resolveBookStreamUrl(book),
      UserLibraryEntry.findOne({ userId, bookId: book._id }).lean(),
      Annotation.find({ userId, bookId: book._id }).sort({ createdAt: -1 }).lean(),
    ]);

    await Book.findByIdAndUpdate(book._id, { $inc: { 'stats.readsCount': 1 } });

    sendSuccess(res, {
      book: book.toObject(),
      streamUrl,
      hasStreamFile: Boolean(streamUrl),
      isPreview: false,
      libraryEntry: libraryEntry || null,
      annotations,
    });
  } catch (err) {
    next(err);
  }
}
