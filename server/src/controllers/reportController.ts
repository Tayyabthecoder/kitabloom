import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Book } from '../models/Book';
import { BookReport } from '../models/BookReport';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

export const createReportSchema = z.object({
  reason: z.enum(['broken_file', 'wrong_metadata', 'copyright_issue', 'inappropriate_content']),
  details: z.string().trim().max(1000).optional(),
});

export async function createBookReport(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { bookId } = req.params;
    if (!mongoose.isValidObjectId(bookId)) {
      throw new AppError(400, 'Invalid book ID');
    }

    const exists = await Book.exists({ _id: bookId });
    if (!exists) {
      throw new AppError(404, 'Book not found');
    }

    const { reason, details } = req.body as z.infer<typeof createReportSchema>;

    const report = await BookReport.create({
      bookId,
      reportedBy: req.user!.id,
      reason,
      details,
    });

    sendSuccess(res, report, 'Thank you. Your report has been sent to moderators.', 201);
  } catch (err) {
    next(err);
  }
}
