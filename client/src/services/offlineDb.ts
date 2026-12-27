import { DBSchema, IDBPDatabase, openDB } from 'idb';
import type { Book } from '@/types';

export interface OfflineBookRecord {
  bookId: string;
  book: Book;
  fileBlob: Blob;
  fileSizeBytes: number;
  savedAt: string;
}

export interface PendingProgressRecord {
  bookId: string;
  percentage: number;
  pdfPage?: number;
  epubCfi?: string;
  updatedAt: string;
}

interface KitabloomOfflineSchema extends DBSchema {
  offlineBooks: {
    key: string;
    value: OfflineBookRecord;
  };
  pendingProgressQueue: {
    key: string;
    value: PendingProgressRecord;
  };
}

let dbPromise: Promise<IDBPDatabase<KitabloomOfflineSchema>> | null = null;

function getOfflineDb(): Promise<IDBPDatabase<KitabloomOfflineSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<KitabloomOfflineSchema>('kitabloom-offline', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('offlineBooks')) {
          db.createObjectStore('offlineBooks', { keyPath: 'bookId' });
        }
        if (!db.objectStoreNames.contains('pendingProgressQueue')) {
          db.createObjectStore('pendingProgressQueue', { keyPath: 'bookId' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveOfflineBook(input: {
  book: Book;
  fileBlob: Blob;
}): Promise<OfflineBookRecord> {
  const db = await getOfflineDb();
  const record: OfflineBookRecord = {
    bookId: input.book._id,
    book: input.book,
    fileBlob: input.fileBlob,
    fileSizeBytes: input.fileBlob.size,
    savedAt: new Date().toISOString(),
  };
  await db.put('offlineBooks', record);
  return record;
}

export async function getOfflineBook(bookId: string): Promise<OfflineBookRecord | undefined> {
  const db = await getOfflineDb();
  return db.get('offlineBooks', bookId);
}

export async function listOfflineBooks(): Promise<OfflineBookRecord[]> {
  const db = await getOfflineDb();
  const all = await db.getAll('offlineBooks');
  return all.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function removeOfflineBook(bookId: string): Promise<void> {
  const db = await getOfflineDb();
  await db.delete('offlineBooks', bookId);
}

export async function queuePendingProgress(item: Omit<PendingProgressRecord, 'updatedAt'>): Promise<void> {
  const db = await getOfflineDb();
  await db.put('pendingProgressQueue', {
    ...item,
    updatedAt: new Date().toISOString(),
  });
}

export async function flushPendingProgressQueue(
  syncFn: (item: PendingProgressRecord) => Promise<void>,
): Promise<number> {
  const db = await getOfflineDb();
  const queued = await db.getAll('pendingProgressQueue');
  let synced = 0;

  for (const item of queued) {
    try {
      await syncFn(item);
      await db.delete('pendingProgressQueue', item.bookId);
      synced += 1;
    } catch {
      // Stop on network error and keep remaining items queued
      break;
    }
  }

  return synced;
}
