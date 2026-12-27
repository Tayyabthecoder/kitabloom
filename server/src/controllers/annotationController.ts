import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Annotation } from '../models/Annotation';
import { Book } from '../models/Book';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

export const createAnnotationSchema = z.object({
  bookId: z.string().trim().min(1),
  type: z.enum(['bookmark', 'highlight', 'note']),
  location: z.object({
    pdfPage: z.number().int().min(1).optional(),
    epubCfiRange: z.string().max(600).optional(),
  }),
  selectedText: z.string().max(3000).optional(),
  noteText: z.string().max(2000).optional(),
  color: z.enum(['yellow', 'green', 'blue', 'pink']).default('yellow'),
});

export async function listAllAnnotations(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const annotations = await Annotation.find({ userId: req.user!.id })
      .populate('bookId', 'title slug author format language textDirection')
      .sort({ createdAt: -1 })
      .lean();

    sendSuccess(
      res,
      annotations.filter((item) => Boolean(item.bookId)),
    );
  } catch (err) {
    next(err);
  }
}

export async function listBookAnnotations(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { bookId } = req.params;
    if (!mongoose.isValidObjectId(bookId)) {
      throw new AppError(400, 'Invalid book ID');
    }

    const annotations = await Annotation.find({
      userId: req.user!.id,
      bookId,
    })
      .sort({ createdAt: -1 })
      .lean();

    sendSuccess(res, annotations);
  } catch (err) {
    next(err);
  }
}

export async function createAnnotation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as z.infer<typeof createAnnotationSchema>;
    if (!mongoose.isValidObjectId(body.bookId)) {
      throw new AppError(400, 'Invalid book ID');
    }

    const exists = await Book.exists({ _id: body.bookId, status: 'published' });
    if (!exists) {
      throw new AppError(404, 'Book not found');
    }

    if (body.location.pdfPage === undefined && !body.location.epubCfiRange) {
      throw new AppError(400, 'Annotation location (pdfPage or epubCfiRange) is required');
    }

    const annotation = await Annotation.create({
      userId: req.user!.id,
      bookId: body.bookId,
      type: body.type,
      location: body.location,
      selectedText: body.selectedText,
      noteText: body.noteText,
      color: body.color,
    });

    sendSuccess(res, annotation, 'Annotation saved', 201);
  } catch (err) {
    next(err);
  }
}

export async function deleteAnnotation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid annotation ID');
    }

    const deleted = await Annotation.findOneAndDelete({
      _id: id,
      userId: req.user!.id,
    });

    if (!deleted) {
      throw new AppError(404, 'Annotation not found');
    }

    sendSuccess(res, null, 'Annotation deleted');
  } catch (err) {
    next(err);
  }
}
