import { apiClient } from '@/api/client';
import type { ApiEnvelope } from '@/types';

export type UploadAssetKind = 'pdf' | 'epub' | 'cover';

interface PresignResponse {
  uploadUrl: string;
  objectKey: string;
  publicUrl?: string;
}

function resolveMimeType(file: File, kind: UploadAssetKind): string {
  if (kind === 'pdf') return 'application/pdf';
  if (kind === 'epub') return file.type === 'application/epub+zip' ? file.type : 'application/epub+zip';
  if (file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/jpeg') {
    return file.type;
  }
  return 'image/jpeg';
}

export async function uploadFileToR2(input: {
  kind: UploadAssetKind;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<{ objectKey: string; publicUrl?: string; fileSizeBytes: number }> {
  const contentType = resolveMimeType(input.file, input.kind);

  const presignRes = await apiClient.post<ApiEnvelope<PresignResponse>>(
    '/admin/uploads/presign',
    {
      kind: input.kind,
      fileName: input.file.name,
      contentType,
      fileSizeBytes: input.file.size,
    },
  );

  const { uploadUrl, objectKey, publicUrl } = presignRes.data.data;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && input.onProgress) {
        input.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        input.onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`R2 upload failed with HTTP ${xhr.status}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Direct upload to Cloudflare R2 failed (check bucket CORS settings).'));
    };

    xhr.send(input.file);
  });

  return {
    objectKey,
    publicUrl,
    fileSizeBytes: input.file.size,
  };
}
