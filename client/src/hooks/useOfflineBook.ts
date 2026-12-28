import { useCallback, useEffect, useState } from 'react';
import { apiClient, getApiErrorMessage, resolveStreamUrl } from '@/api/client';
import {
  getOfflineBook,
  removeOfflineBook,
  saveOfflineBook,
} from '@/services/offlineDb';
import type { ApiEnvelope, Book, ReaderSessionData } from '@/types';

export function useOfflineBook(bookId?: string) {
  const [isSavedOffline, setIsSavedOffline] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookId) return;
    let active = true;
    getOfflineBook(bookId)
      .then((record) => {
        if (active) setIsSavedOffline(Boolean(record));
      })
      .catch(() => {
        if (active) setIsSavedOffline(false);
      });
    return () => {
      active = false;
    };
  }, [bookId]);

  const downloadForOffline = useCallback(async (book: Book) => {
    setDownloading(true);
    setProgress(0);
    setError(null);

    try {
      const sessionRes = await apiClient.get<ApiEnvelope<ReaderSessionData>>(
        `/books/${book._id}/read-session`,
      );
      const streamUrl = resolveStreamUrl(sessionRes.data.data.streamUrl);
      if (!streamUrl) {
        throw new Error('This book does not have a downloadable file yet.');
      }

      const fileRes = await fetch(streamUrl);
      if (!fileRes.ok) {
        throw new Error(`Download failed (HTTP ${fileRes.status})`);
      }

      const contentLength = Number(fileRes.headers.get('content-length') || 0);
      const reader = fileRes.body?.getReader();

      let blob: Blob;
      if (reader && contentLength > 0) {
        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            setProgress(Math.min(99, Math.round((received / contentLength) * 100)));
          }
        }
        blob = new Blob(chunks, {
          type: book.format === 'pdf' ? 'application/pdf' : 'application/epub+zip',
        });
      } else {
        blob = await fileRes.blob();
      }

      await saveOfflineBook({ book, fileBlob: blob });
      setProgress(100);
      setIsSavedOffline(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not download book for offline reading'));
    } finally {
      setDownloading(false);
    }
  }, []);

  const deleteOfflineCopy = useCallback(async (id: string) => {
    await removeOfflineBook(id);
    setIsSavedOffline(false);
  }, []);

  return {
    isSavedOffline,
    downloading,
    progress,
    error,
    downloadForOffline,
    deleteOfflineCopy,
  };
}
