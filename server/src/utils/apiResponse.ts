import { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message?: string,
  statusCode = 200,
  meta?: PaginationMeta,
): Response {
  const payload: {
    success: true;
    data: T;
    message?: string;
    meta?: PaginationMeta;
  } = {
    success: true,
    data,
  };

  if (message) payload.message = message;
  if (meta) payload.meta = meta;

  return res.status(statusCode).json(payload);
}
