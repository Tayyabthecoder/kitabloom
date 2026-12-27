import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';

export async function ensureDbConnection(
  _req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    next();
  } catch (err) {
    next(err);
  }
}
