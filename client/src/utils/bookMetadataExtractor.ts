import ePub from 'epubjs';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedBookMetadata {
  format: 'pdf' | 'epub';
  title?: string;
  author?: string;
  description?: string;
  language?: 'en' | 'ur' | 'other';
  pageCount?: number;
  coverFile?: File;
  coverPreviewUrl?: string;
}

function blobToCoverFile(blob: Blob, baseName: string): File {
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  return new File([blob], `${baseName}-cover.${ext}`, { type: blob.type || 'image/jpeg' });
}

async function extractPdfMetadata(file: File): Promise<ExtractedBookMetadata> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  try {
    const pageCount = pdf.numPages;
    let title: string | undefined;
    let author: string | undefined;

    try {
      const meta = await pdf.getMetadata();
      const info = meta?.info as Record<string, unknown> | undefined;
      if (typeof info?.Title === 'string' && info.Title.trim()) title = info.Title.trim();
      if (typeof info?.Author === 'string' && info.Author.trim()) author = info.Author.trim();
    } catch {
      // Optional PDF metadata
    }

    let coverFile: File | undefined;
    let coverPreviewUrl: string | undefined;

    try {
      const firstPage = await pdf.getPage(1);
      const baseViewport = firstPage.getViewport({ scale: 1 });
      const scale = Math.min(1.5, Math.max(0.5, 480 / baseViewport.width));
      const viewport = firstPage.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');

      if (ctx) {
        await firstPage.render({ canvasContext: ctx, viewport }).promise;
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/webp', 0.85),
        );
        if (blob) {
          coverFile = blobToCoverFile(blob, file.name.replace(/\.[^/.]+$/, ''));
          coverPreviewUrl = URL.createObjectURL(coverFile);
        }
      }
    } catch {
      // Cover render fallback is optional
    }

    return {
      format: 'pdf',
      title,
      author,
      pageCount,
      coverFile,
      coverPreviewUrl,
    };
  } finally {
    await pdf.destroy();
  }
}

async function extractEpubMetadata(file: File): Promise<ExtractedBookMetadata> {
  const arrayBuffer = await file.arrayBuffer();
  const book = ePub(arrayBuffer);

  try {
    await book.ready;
    const metadata = await book.loaded.metadata;
    const spine = (await book.loaded.spine) as unknown as { items?: unknown[]; length?: number };
    const spineCount = Array.isArray(spine?.items)
      ? spine.items.length
      : typeof spine?.length === 'number'
        ? spine.length
        : undefined;

    const rawLang = (metadata?.language || '').toLowerCase();
    const language: 'en' | 'ur' | 'other' | undefined = rawLang.startsWith('ur')
      ? 'ur'
      : rawLang.startsWith('en')
        ? 'en'
        : rawLang
          ? 'other'
          : undefined;

    let coverFile: File | undefined;
    let coverPreviewUrl: string | undefined;

    try {
      const internalCoverUrl = await book.coverUrl();
      if (internalCoverUrl) {
        const res = await fetch(internalCoverUrl);
        if (res.ok) {
          const blob = await res.blob();
          if (blob.size > 0) {
            coverFile = blobToCoverFile(blob, file.name.replace(/\.[^/.]+$/, ''));
            coverPreviewUrl = URL.createObjectURL(coverFile);
          }
        }
      }
    } catch {
      // Cover extraction optional
    }

    return {
      format: 'epub',
      title: metadata?.title?.trim() || undefined,
      author: metadata?.creator?.trim() || undefined,
      description: metadata?.description?.trim() || undefined,
      language,
      pageCount: spineCount && spineCount > 0 ? spineCount : undefined,
      coverFile,
      coverPreviewUrl,
    };
  } finally {
    book.destroy();
  }
}

export async function extractBookMetadata(file: File): Promise<ExtractedBookMetadata> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    return extractPdfMetadata(file);
  }
  if (lower.endsWith('.epub') || file.type === 'application/epub+zip') {
    return extractEpubMetadata(file);
  }
  throw new Error('Only .pdf and .epub files are supported');
}
