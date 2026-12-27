import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Annotation } from '../models/Annotation';
import { Book, IBook } from '../models/Book';
import { UserLibraryEntry } from '../models/UserLibraryEntry';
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

function resolveBookStreamUrl(book: IBook): string | null {
  if (book.storage?.fileUrl) {
    return book.storage.fileUrl;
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
    const streamUrl = resolveBookStreamUrl(book);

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

    const streamUrl = resolveBookStreamUrl(book);
    const [libraryEntry, annotations] = await Promise.all([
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
