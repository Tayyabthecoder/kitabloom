import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import net from 'net';
import { Readable } from 'stream';
import type { ReadableStream as NodeReadableStream } from 'stream/web';
import { Annotation } from '../models/Annotation';
import { Book, IBook } from '../models/Book';
import { UserLibraryEntry } from '../models/UserLibraryEntry';
import {
  createPresignedReadUrl,
  isValidB2ObjectKey,
  resolveBookCoverInObject,
} from '../services/b2Service';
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

function resolveRawBookUrl(book: IBook): string | null {
  if (book.storage?.fileUrl) {
    return book.storage.fileUrl;
  }
  if (book.externalSource?.externalFileUrl) {
    return book.externalSource.externalFileUrl;
  }
  return null;
}

async function resolveBookStreamUrl(book: IBook): Promise<string | null> {
  if (book.storage?.fileKey && isValidB2ObjectKey(book.storage.fileKey)) {
    return createPresignedReadUrl(book.storage.fileKey, 3600);
  }
  const rawUrl = resolveRawBookUrl(book);
  if (!rawUrl) return null;
  return `/api/v1/books/${book._id.toString()}/file.${book.format}`;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    return (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80') ||
      normalized.startsWith('::ffff:127.') ||
      normalized.startsWith('::ffff:10.') ||
      normalized.startsWith('::ffff:192.168.') ||
      normalized.startsWith('::ffff:169.254.')
    );
  }
  return false;
}

export function isSafeRemoteUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }

  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    return false;
  }

  return true;
}

export async function getPreviewSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const book = await findPublishedBook(req.params.id);
    const [streamUrl, resolvedBook] = await Promise.all([
      resolveBookStreamUrl(book),
      resolveBookCoverInObject(book.toObject()),
    ]);

    sendSuccess(res, {
      book: resolvedBook,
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

    const [streamUrl, resolvedBook, libraryEntry, annotations] = await Promise.all([
      resolveBookStreamUrl(book),
      resolveBookCoverInObject(book.toObject()),
      UserLibraryEntry.findOne({ userId, bookId: book._id }).lean(),
      Annotation.find({ userId, bookId: book._id }).sort({ createdAt: -1 }).lean(),
    ]);

    await Book.findByIdAndUpdate(book._id, { $inc: { 'stats.readsCount': 1 } });

    sendSuccess(res, {
      book: resolvedBook,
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

export async function streamBookFile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const book = await findPublishedBook(req.params.id);
    if (book.storage?.fileKey && isValidB2ObjectKey(book.storage.fileKey)) {
      const signedUrl = await createPresignedReadUrl(book.storage.fileKey, 3600);
      res.redirect(302, signedUrl);
      return;
    }

    const rawUrl = resolveRawBookUrl(book);
    if (!rawUrl) {
      throw new AppError(404, 'No file URL configured for this book');
    }

    if (!isSafeRemoteUrl(rawUrl)) {
      throw new AppError(400, 'Unsafe or unsupported remote file URL');
    }

    const upstreamHeaders: Record<string, string> = {
      'User-Agent': 'Kitabloom-Reader/2.0',
    };
    if (typeof req.headers.range === 'string' && req.headers.range.trim()) {
      upstreamHeaders.Range = req.headers.range;
    }

    const upstream = await fetch(rawUrl, {
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    });

    if (upstream.url && !isSafeRemoteUrl(upstream.url)) {
      throw new AppError(400, 'Upstream redirected to an unsafe URL');
    }

    if (!upstream.ok && upstream.status !== 206) {
      throw new AppError(502, `Upstream file host returned HTTP ${upstream.status}`);
    }

    const fallbackType = book.format === 'pdf' ? 'application/pdf' : 'application/epub+zip';
    const contentType = upstream.headers.get('content-type') || fallbackType;
    const contentLength = upstream.headers.get('content-length');
    const contentRange = upstream.headers.get('content-range');
    const acceptRanges = upstream.headers.get('accept-ranges');

    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    if (contentRange) res.setHeader('Content-Range', contentRange);
    if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);

    if (!upstream.body) {
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
      return;
    }

    const nodeStream = Readable.fromWeb(upstream.body as unknown as NodeReadableStream);
    res.on('close', () => {
      nodeStream.destroy();
    });
    nodeStream.on('error', (err) => {
      if (!res.headersSent) {
        next(err);
      } else {
        res.end();
      }
    });
    nodeStream.pipe(res);
  } catch (err) {
    next(err);
  }
}
