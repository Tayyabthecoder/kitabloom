import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  Heart,
  Highlighter,
  LogIn,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { BookCover } from '@/components/common/BookCover';
import { useAuth } from '@/context/AuthContext';
import {
  listOfflineBooks,
  OfflineBookRecord,
  removeOfflineBook,
} from '@/services/offlineDb';
import type { ApiEnvelope, Book, BookAnnotation, ShelfType, UserLibraryEntry } from '@/types';

type LibraryTab =
  | 'currently_reading'
  | 'want_to_read'
  | 'favorites'
  | 'completed'
  | 'offline'
  | 'annotations';

const VALID_TABS = new Set<LibraryTab>([
  'currently_reading',
  'want_to_read',
  'favorites',
  'completed',
  'offline',
  'annotations',
]);

const TABS: Array<{ id: LibraryTab; label: string }> = [
  { id: 'currently_reading', label: 'Currently Reading' },
  { id: 'want_to_read', label: 'Want to Read' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'completed', label: 'Completed' },
  { id: 'offline', label: 'Offline Downloads' },
  { id: 'annotations', label: 'Bookmarks & Notes' },
];

export function LibraryPage() {
  const { isAuthenticated, isLoading: authLoading, openAuthModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get('tab') as LibraryTab | null;
  const tab: LibraryTab = paramTab && VALID_TABS.has(paramTab) ? paramTab : 'currently_reading';
  const setTab = (nextTab: LibraryTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', nextTab);
      return next;
    });
  };
  const [entries, setEntries] = useState<UserLibraryEntry[]>([]);
  const [annotations, setAnnotations] = useState<BookAnnotation[]>([]);
  const [offlineBooks, setOfflineBooks] = useState<OfflineBookRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLibrary = useCallback(async () => {
    const cached = await listOfflineBooks().catch(() => []);
    setOfflineBooks(cached);

    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [libRes, annRes] = await Promise.all([
        apiClient.get<ApiEnvelope<UserLibraryEntry[]>>('/library'),
        apiClient.get<ApiEnvelope<BookAnnotation[]>>('/annotations'),
      ]);
      setEntries(libRes.data.data);
      setAnnotations(annRes.data.data);
      setError(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load your library'));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const handleRemoveOffline = async (bookId: string) => {
    await removeOfflineBook(bookId);
    setOfflineBooks((prev) => prev.filter((item) => item.bookId !== bookId));
  };

  const handleClearAllOffline = async () => {
    await Promise.all(offlineBooks.map((item) => removeOfflineBook(item.bookId)));
    setOfflineBooks([]);
  };

  useEffect(() => {
    if (!authLoading) {
      void loadLibrary();
    }
  }, [authLoading, loadLibrary]);

  const filteredEntries = useMemo(() => {
    if (tab === 'favorites') {
      return entries.filter((e) => e.isFavorite || e.shelf === 'favorites');
    }
    if (tab === 'currently_reading' || tab === 'want_to_read' || tab === 'completed') {
      return entries.filter((e) => e.shelf === tab);
    }
    return [];
  }, [entries, tab]);

  const tabCounts = useMemo<Record<LibraryTab, number>>(
    () => ({
      currently_reading: entries.filter((e) => e.shelf === 'currently_reading').length,
      want_to_read: entries.filter((e) => e.shelf === 'want_to_read').length,
      favorites: entries.filter((e) => e.isFavorite || e.shelf === 'favorites').length,
      completed: entries.filter((e) => e.shelf === 'completed').length,
      offline: offlineBooks.length,
      annotations: annotations.length,
    }),
    [entries, offlineBooks.length, annotations.length],
  );

  const totalOfflineMb = useMemo(
    () =>
      (offlineBooks.reduce((sum, item) => sum + item.fileSizeBytes, 0) / (1024 * 1024)).toFixed(1),
    [offlineBooks],
  );

  const handleMoveShelf = async (bookId: string, shelf: ShelfType) => {
    try {
      await apiClient.put(`/library/${bookId}`, { shelf });
      await loadLibrary();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update shelf'));
    }
  };

  const handleToggleFavorite = async (entry: UserLibraryEntry) => {
    const book = entry.bookId as Book;
    try {
      await apiClient.put(`/library/${book._id}`, { isFavorite: !entry.isFavorite });
      await loadLibrary();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update favorite'));
    }
  };

  const handleDeleteAnnotation = async (id: string) => {
    try {
      await apiClient.delete(`/annotations/${id}`);
      setAnnotations((prev) => prev.filter((a) => a._id !== id));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not delete annotation'));
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-terracotta border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated && offlineBooks.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-sm">
          <BookOpen className="mx-auto h-10 w-10 text-terracotta" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-ink">
            Your Personal Library
          </h1>
          <p className="mt-2 text-sm text-umber">
            Sign in for free to keep track of books you’re reading, save favorites, and sync
            highlights and reading notes across devices.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="rounded-xl border border-border bg-paper px-5 py-2.5 text-sm font-semibold text-ink hover:bg-subtle"
            >
              Create Free Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeTab: LibraryTab = !isAuthenticated && offlineBooks.length > 0 ? 'offline' : tab;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <div className="border-b border-border pb-6">
        <h1 className="font-display text-3xl font-semibold text-ink">My Library</h1>
        <p className="mt-1 text-sm text-umber">
          Manage your reading shelves, jump back into saved pages, and review your notes.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === t.id
                  ? 'bg-terracotta text-white'
                  : 'border border-border bg-surface text-umber hover:text-ink'
              }`}
            >
              <span>{t.label}</span>
              {tabCounts[t.id] > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    activeTab === t.id ? 'bg-white/20 text-white' : 'bg-subtle text-ink'
                  }`}
                >
                  {tabCounts[t.id]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-5 rounded-xl border border-terracotta/30 bg-terracotta/10 px-4 py-3 text-sm text-terracotta">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-36 animate-pulse rounded-2xl bg-subtle" />
          ))}
        </div>
      ) : activeTab === 'offline' ? (
        offlineBooks.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-border bg-surface p-10 text-center">
            <Download className="mx-auto h-9 w-9 text-forest" />
            <h2 className="mt-3 font-display text-xl font-semibold text-ink">
              No Offline Books Saved Yet
            </h2>
            <p className="mt-1.5 text-sm text-umber">
              Open any book and click “Save for Offline” to read without an internet connection.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-xs">
              <span className="font-medium text-umber">
                {offlineBooks.length} {offlineBooks.length === 1 ? 'book' : 'books'} saved locally •{' '}
                <strong className="text-ink">{totalOfflineMb} MB</strong> used
              </span>
              <button
                type="button"
                onClick={() => void handleClearAllOffline()}
                className="font-semibold text-terracotta hover:underline"
              >
                Clear All Offline
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {offlineBooks.map((item) => (
              <div
                key={item.bookId}
                className="flex gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm"
              >
                <div className="w-20 shrink-0">
                  <BookCover book={item.book} size="sm" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <span className="inline-block rounded bg-forest/15 px-2 py-0.5 text-[10px] font-semibold text-forest">
                      Available Offline ✓
                    </span>
                    <h3 className="mt-1.5 line-clamp-1 font-display text-base font-semibold text-ink">
                      {item.book.title}
                    </h3>
                    <p className="truncate text-xs text-umber">{item.book.author}</p>
                    <p className="mt-1 text-[11px] text-umber">
                      {(item.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB •{' '}
                      {item.book.format.toUpperCase()}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <Link
                      to={`/read/${item.bookId}`}
                      className="rounded-lg bg-forest px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Read Offline
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleRemoveOffline(item.bookId)}
                      aria-label="Remove offline book"
                      className="rounded-lg border border-border p-1.5 text-umber hover:text-terracotta"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            </div>
          </div>
        )
      ) : activeTab === 'annotations' ? (
        <div className="mt-6 space-y-3">
          {annotations.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-umber">
              You haven’t saved any bookmarks, highlights, or notes yet.
            </div>
          ) : (
            annotations.map((ann) => {
              const book = ann.bookId as Pick<
                Book,
                '_id' | 'title' | 'slug' | 'author' | 'format'
              >;
              const query = ann.location.pdfPage
                ? `?page=${ann.location.pdfPage}`
                : ann.location.epubCfiRange
                  ? `?cfi=${encodeURIComponent(ann.location.epubCfiRange)}`
                  : '';

              return (
                <div
                  key={ann._id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-terracotta">
                      {ann.type === 'bookmark' && <Bookmark className="h-3.5 w-3.5" />}
                      {ann.type === 'highlight' && <Highlighter className="h-3.5 w-3.5" />}
                      {ann.type === 'note' && <StickyNote className="h-3.5 w-3.5" />}
                      <span className="capitalize">{ann.type}</span>
                      {ann.location.pdfPage && <span>• Page {ann.location.pdfPage}</span>}
                    </div>

                    <Link
                      to={`/read/${book._id}${query}`}
                      className="mt-1 block font-display text-base font-semibold text-ink hover:text-terracotta"
                    >
                      {book.title}
                    </Link>

                    {ann.selectedText && (
                      <p className="mt-1.5 border-l-2 border-amber pl-2.5 text-xs italic text-umber">
                        “{ann.selectedText}”
                      </p>
                    )}
                    {ann.noteText && <p className="mt-1.5 text-sm text-ink">{ann.noteText}</p>}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      to={`/read/${book._id}${query}`}
                      className="rounded-xl border border-border bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:border-terracotta hover:text-terracotta"
                    >
                      Open in Reader
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAnnotation(ann._id)}
                      aria-label="Delete annotation"
                      className="rounded-xl border border-border p-2 text-umber hover:text-terracotta"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-border bg-surface p-10 text-center">
          <p className="font-display text-xl font-semibold text-ink">This shelf is empty</p>
          <p className="mt-1 text-sm text-umber">
            Explore the catalog and add books to your reading shelves.
          </p>
          <Link
            to="/browse"
            className="mt-5 inline-block rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
          >
            Browse Books
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredEntries.map((entry) => {
            const book = entry.bookId as Book;
            const pct = entry.progress?.percentage || 0;

            return (
              <div
                key={entry._id}
                className="flex gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm"
              >
                <Link to={`/books/${book.slug || book._id}`} className="w-20 shrink-0">
                  <BookCover book={book} size="sm" />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/books/${book.slug || book._id}`}
                        className="line-clamp-1 font-display text-base font-semibold text-ink hover:text-terracotta"
                      >
                        {book.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(entry)}
                        aria-label="Toggle favorite"
                        className="shrink-0 text-umber hover:text-terracotta"
                      >
                        <Heart
                          className={`h-4 w-4 ${entry.isFavorite ? 'fill-terracotta text-terracotta' : ''}`}
                        />
                      </button>
                    </div>
                    <p className="truncate text-xs text-umber">{book.author}</p>

                    <div className="mt-3">
                      <div className="flex justify-between text-[11px] text-umber">
                        <span>{pct > 0 ? `${pct}% read` : 'Not started'}</span>
                        {book.format === 'pdf' && entry.progress?.pdfPage > 1 && (
                          <span>Page {entry.progress.pdfPage}</span>
                        )}
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full bg-terracotta"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <Link
                      to={`/read/${book._id}`}
                      className="rounded-lg bg-terracotta px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      {pct > 0 ? 'Continue' : 'Read'}
                    </Link>

                    <select
                      aria-label="Move to shelf"
                      value={entry.shelf}
                      onChange={(e) => void handleMoveShelf(book._id, e.target.value as ShelfType)}
                      className="rounded-lg border border-border bg-paper px-2 py-1 text-[11px] font-medium text-ink"
                    >
                      <option value="currently_reading">Currently Reading</option>
                      <option value="want_to_read">Want to Read</option>
                      <option value="favorites">Favorites</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
