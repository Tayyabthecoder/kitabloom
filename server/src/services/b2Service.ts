import crypto from 'crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import slugify from 'slugify';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

export type B2UploadKind = 'book' | 'cover';

export interface PresignUploadInput {
  kind: B2UploadKind;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
}

export interface PresignUploadResult {
  uploadUrl: string;
  objectKey: string;
  publicUrl?: string;
  expiresIn: number;
  requiredHeaders: {
    'Content-Type': string;
  };
}

const MAX_BOOK_BYTES = 100 * 1024 * 1024; // 100 MB
const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_BOOK_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/epub+zip': 'epub',
};

const ALLOWED_COVER_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

let cachedClient: { signature: string; client: S3Client } | null = null;

export function isB2Configured(): boolean {
  return Boolean(env.b2KeyId && env.b2ApplicationKey && env.b2BucketName && env.b2Endpoint);
}

export function getB2Client(): S3Client {
  if (!isB2Configured()) {
    throw new AppError(
      503,
      'Backblaze B2 storage is not configured on the server (missing B2_* environment variables)',
    );
  }

  const signature = `${env.b2Endpoint}|${env.b2Region}|${env.b2KeyId}|${env.b2ApplicationKey}`;
  if (!cachedClient || cachedClient.signature !== signature) {
    cachedClient = {
      signature,
      client: new S3Client({
        region: env.b2Region,
        endpoint: env.b2Endpoint,
        credentials: {
          accessKeyId: env.b2KeyId,
          secretAccessKey: env.b2ApplicationKey,
        },
        forcePathStyle: true,
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      }),
    };
  }

  return cachedClient.client;
}

export function isValidB2ObjectKey(key: string): boolean {
  if (!key || key.startsWith('/') || key.includes('..') || key.includes('\\')) {
    return false;
  }
  return /^(books|covers)\/[a-zA-Z0-9._/-]+$/.test(key);
}

function buildObjectKey(kind: B2UploadKind, fileName: string, ext: string): string {
  const year = new Date().getUTCFullYear();
  const baseName = fileName.replace(/\.[^/.]+$/, '');
  const safeBase =
    slugify(baseName, { lower: true, strict: true }).slice(0, 60) || kind;
  const random = crypto.randomUUID();
  const prefix = kind === 'book' ? 'books' : 'covers';
  return `${prefix}/${year}/${random}-${safeBase}.${ext}`;
}

export async function createPresignedUploadUrl(
  input: PresignUploadInput,
): Promise<PresignUploadResult> {
  const client = getB2Client();
  const normalizedType = input.contentType.toLowerCase().split(';')[0].trim();

  let ext: string | undefined;
  if (input.kind === 'book') {
    ext = ALLOWED_BOOK_MIME[normalizedType];
    if (!ext) {
      throw new AppError(400, 'Book upload must be a PDF or EPUB file');
    }
    if (input.fileSizeBytes <= 0 || input.fileSizeBytes > MAX_BOOK_BYTES) {
      throw new AppError(400, 'Book file size must be between 1 byte and 100 MB');
    }
  } else {
    ext = ALLOWED_COVER_MIME[normalizedType];
    if (!ext) {
      throw new AppError(400, 'Cover upload must be JPEG, PNG, or WebP');
    }
    if (input.fileSizeBytes <= 0 || input.fileSizeBytes > MAX_COVER_BYTES) {
      throw new AppError(400, 'Cover image size must be between 1 byte and 5 MB');
    }
  }

  const objectKey = buildObjectKey(input.kind, input.fileName, ext);
  const expiresIn = 900; // 15 minutes

  const command = new PutObjectCommand({
    Bucket: env.b2BucketName,
    Key: objectKey,
    ContentType: normalizedType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn });
  const publicUrl =
    input.kind === 'cover' && env.b2PublicBaseUrl
      ? `${env.b2PublicBaseUrl}/${objectKey}`
      : undefined;

  return {
    uploadUrl,
    objectKey,
    ...(publicUrl ? { publicUrl } : {}),
    expiresIn,
    requiredHeaders: {
      'Content-Type': normalizedType,
    },
  };
}

export async function createPresignedReadUrl(
  objectKey: string,
  expiresIn = 3600,
): Promise<string> {
  if (!isValidB2ObjectKey(objectKey)) {
    throw new AppError(400, 'Invalid storage object key');
  }
  const client = getB2Client();
  const command = new GetObjectCommand({
    Bucket: env.b2BucketName,
    Key: objectKey,
  });
  return getSignedUrl(client, command, { expiresIn });
}

export async function deleteB2Object(objectKey?: string): Promise<void> {
  if (!objectKey || !isB2Configured() || !isValidB2ObjectKey(objectKey)) {
    return;
  }
  try {
    const client = getB2Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: env.b2BucketName,
        Key: objectKey,
      }),
    );
  } catch (err) {
    console.warn(`Failed to delete B2 object "${objectKey}":`, err);
  }
}

export async function resolveBookCoverInObject<
  T extends { storage?: { coverKey?: string; coverUrl?: string } },
>(book: T): Promise<T> {
  const coverKey = book.storage?.coverKey;
  if (!coverKey || !isValidB2ObjectKey(coverKey)) {
    return book;
  }

  let resolvedCoverUrl: string | undefined;
  if (env.b2PublicBaseUrl) {
    resolvedCoverUrl = `${env.b2PublicBaseUrl}/${coverKey}`;
  } else if (isB2Configured()) {
    resolvedCoverUrl = await createPresignedReadUrl(coverKey, 3600);
  }

  if (!resolvedCoverUrl) {
    return book;
  }

  return {
    ...book,
    storage: {
      ...book.storage,
      coverUrl: resolvedCoverUrl,
    },
  };
}

export async function resolveBookCoversInList<
  T extends { storage?: { coverKey?: string; coverUrl?: string } },
>(books: T[]): Promise<T[]> {
  if (books.length === 0) return books;
  return Promise.all(books.map((book) => resolveBookCoverInObject(book)));
}
