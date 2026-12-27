import crypto from 'crypto';
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

export type UploadAssetKind = 'pdf' | 'epub' | 'cover';

const ALLOWED_CONTENT_TYPES: Record<UploadAssetKind, { mimeTypes: string[]; maxBytes: number; extMap: Record<string, string> }> = {
  pdf: {
    mimeTypes: ['application/pdf'],
    maxBytes: 150 * 1024 * 1024, // 150 MB
    extMap: { 'application/pdf': 'pdf' },
  },
  epub: {
    mimeTypes: ['application/epub+zip', 'application/octet-stream'],
    maxBytes: 80 * 1024 * 1024, // 80 MB
    extMap: {
      'application/epub+zip': 'epub',
      'application/octet-stream': 'epub',
    },
  },
  cover: {
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 10 * 1024 * 1024, // 10 MB
    extMap: {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    },
  },
};

let r2ClientInstance: S3Client | null = null;

export function isR2Configured(): boolean {
  return Boolean(
    env.r2AccountId &&
      env.r2AccessKeyId &&
      env.r2SecretAccessKey &&
      env.r2BucketName,
  );
}

export function getR2Client(): S3Client {
  if (!isR2Configured()) {
    throw new AppError(
      503,
      'Cloudflare R2 storage is not configured. Check R2_* environment variables.',
    );
  }
  if (!r2ClientInstance) {
    r2ClientInstance = new S3Client({
      region: 'auto',
      endpoint: `https://${env.r2AccountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.r2AccessKeyId,
        secretAccessKey: env.r2SecretAccessKey,
      },
    });
  }
  return r2ClientInstance;
}

function sanitizeBaseName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || 'asset';
}

export function buildR2ObjectKey(
  kind: UploadAssetKind,
  fileName: string,
  contentType: string,
): string {
  const rules = ALLOWED_CONTENT_TYPES[kind];
  const ext = rules.extMap[contentType] || kind;
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const folder = kind === 'cover' ? 'covers' : 'books';
  const id = crypto.randomBytes(6).toString('hex');
  return `${folder}/${yyyy}/${mm}/${sanitizeBaseName(fileName)}-${id}.${ext}`;
}

export function buildPublicCoverUrl(objectKey: string): string | undefined {
  if (!env.r2PublicCoverBaseUrl) return undefined;
  const base = env.r2PublicCoverBaseUrl.replace(/\/+$/, '');
  return `${base}/${objectKey}`;
}

export async function createPresignedUpload(input: {
  kind: UploadAssetKind;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
}): Promise<{ uploadUrl: string; objectKey: string; publicUrl?: string }> {
  const rules = ALLOWED_CONTENT_TYPES[input.kind];
  if (!rules.mimeTypes.includes(input.contentType)) {
    throw new AppError(
      400,
      `Unsupported contentType "${input.contentType}" for ${input.kind}`,
    );
  }
  if (input.fileSizeBytes <= 0 || input.fileSizeBytes > rules.maxBytes) {
    const maxMb = Math.round(rules.maxBytes / (1024 * 1024));
    throw new AppError(400, `File size must be between 1 byte and ${maxMb} MB`);
  }

  const client = getR2Client();
  const objectKey = buildR2ObjectKey(input.kind, input.fileName, input.contentType);

  const command = new PutObjectCommand({
    Bucket: env.r2BucketName,
    Key: objectKey,
    ContentType: input.contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 600 });

  return {
    uploadUrl,
    objectKey,
    ...(input.kind === 'cover' ? { publicUrl: buildPublicCoverUrl(objectKey) } : {}),
  };
}

export async function createPresignedReadUrl(
  objectKey: string,
  expiresInSeconds = 900,
): Promise<string> {
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: env.r2BucketName,
    Key: objectKey,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function uploadBufferToR2(input: {
  objectKey: string;
  body: Buffer | Uint8Array;
  contentType: string;
}): Promise<void> {
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: env.r2BucketName,
      Key: input.objectKey,
      Body: input.body,
      ContentType: input.contentType,
    }),
  );
}

export async function deleteR2Objects(keys: Array<string | undefined | null>): Promise<number> {
  const validKeys = keys.filter((k): k is string => Boolean(k && k.trim()));
  if (validKeys.length === 0 || !isR2Configured()) {
    return 0;
  }

  const client = getR2Client();
  await client.send(
    new DeleteObjectsCommand({
      Bucket: env.r2BucketName,
      Delete: {
        Objects: validKeys.map((Key) => ({ Key })),
        Quiet: true,
      },
    }),
  );

  return validKeys.length;
}
