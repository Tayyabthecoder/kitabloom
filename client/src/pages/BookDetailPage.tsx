import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Flag,
  Globe,
  Loader2,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { BookCard } from '@/components/common/BookCard';
import { BookCover } from '@/components/common/BookCover';
import { ReportBookModal } from '@/components/common/ReportBookModal';
import { ReviewsSection } from '@/components/common/ReviewsSection';
import { getCategoryMeta } from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { useOfflineBook } from '@/hooks/useOfflineBook';
import type { ApiEnvelope, Book, UserLibraryEntry } from '@/types';

const SHELF_OPTIONS = [
  { value: 'want_to_read', label: 'Want to Read' },
  { value: 'currently_reading', label: 'Currently Reading' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'completed', label: 'Completed' },
];

function formatReadingTime(pageCount?: number, format?: 'pdf' | 'epub'): string | null {
  if (!pageCount || pageCount <= 0) return null;
  const minutes =
    format === 'epub' && pageCount <= 35 ? pageCount * 15 : Math.round(pageCount * 1.5);
  if (minutes < 60) return `~${minutes} min read`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem >= 10 ? `~${hours}h ${rem}m read` : `~${hours}h read`;
}

export function BookDetailPage() {
  const { idOrSlug } = useParams<{ idOrSlug: string }>();
  const { isAuthenticated, openAuthModal } = useAuth();
  const navigate = useNavigate();

  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shelfMenuOpen, setShelfMenuOpen] = useState(false);
  const [selectedShelf, setSelectedShelf] = useState<string | null>(null);
  const [readingProgressPct, setReadingProgressPct] = useState<number>(0);
  const [relatedBooks, setRelatedBooks] = useState<Book[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const offline = useOfflineBook(book?._id);

  useEffect(() => {
    if (!idOrSlug) return;
    let active = true;
    setLoading(true);
    setSelectedShelf(null);
    setReadingProgressPct(0);
    setRelatedBooks([]);

    apiClient
      .get<ApiEnvelope<Book>>(`/books/${encodeURIComponent(idOrSlug)}`)
      .then((res) => {
        if (active) {
          setBook(res.data.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Book not found'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [idOrSlug]);

  useEffect(() => {
    if (!book?._id) return;
    let active = true;

    const primaryCategory = book.categories?.[0];
    if (primaryCategory) {
      apiClient
        .get<ApiEnvelope<Book[]>>('/books', {
          params: { category: primaryCategory, limit: 5, sort: 'popular' },
        })
        .then((res) => {
          if (!active) return;
          const filtered = res.data.data.filter((item) => item._id !== book._id).slice(0, 4);
          setRelatedBooks(filtered);
        })
        .catch(() => {
          if (active) setRelatedBooks([]);
        });
    }

    if (isAuthenticated) {
      apiClient
        .get<ApiEnvelope<UserLibraryEntry[]>>('/library')
        .then((res) => {
          if (!active) return;
          const match = res.data.data.find((entry) => {
            const entryBookId = typeof entry.bookId === 'string' ? entry.bookId : entry.bookId?._id;
            return entryBookId === book._id;
          });
          if (match) {
            setSelectedShelf(match.shelf);
            setReadingProgressPct(match.progress?.percentage || 0);
          }
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [book?._id, book?.categories, isAuthenticated]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-[280px,1fr]">
          <div className="aspect-[2/3] animate-pulse rounded-2xl bg-subtle" />
          <div className="space-y-4">
            <div className="h-8 w-2/3 animate-pulse rounded bg-subtle" />
            <div className="h-5 w-1/3 animate-pulse rounded bg-subtle" />
            <div className="h-28 w-full animate-pulse rounded-xl bg-subtle" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Book not found</h1>
        <p className="mt-2 text-sm text-umber">{error || 'This title may have been archived.'}</p>
        <Link
          to="/browse"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Browse
        </Link>
      </div>
    );
  }

  const isTtsReady = book.tags?.includes('tts-ready') || book.format === 'epub';
  const readingTimeLabel = formatReadingTime(book.pageCount, book.format);

  const handleSelectShelf = async (shelfLabel: string, shelfValue: string) => {
    setShelfMenuOpen(false);
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    try {
      await apiClient.put(`/library/${book._id}`, { shelf: shelfValue });
      setSelectedShelf(shelfValue);
      setNotice(`Saved to "${shelfLabel}" in My Library.`);
    } catch (err) {
      setNotice(getApiErrorMessage(err, 'Could not update reading shelf.'));
    }
  };

  const handleSaveOffline = async () => {
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    if (offline.isSavedOffline) {
      await offline.deleteOfflineCopy(book._id);
      setNotice('Removed offline copy from this device.');
    } else {
      await offline.downloadForOffline(book);
    }
  };

  const handleReportIssue = () => {
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    setReportOpen(true);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <Link
        to="/browse"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-umber transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Catalog
      </Link>

      <div className="grid gap-8 md:grid-cols-[260px,1fr] lg:gap-12">
        {/* Left Column: Cover & Actions */}
        <div>
          <div className="mx-auto max-w-[260px]">
            <BookCover book={book} size="lg" className="shadow-md" />
          </div>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={() => navigate(`/read/${book._id}`)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
            >
              <BookOpen className="h-4 w-4" />
              {isAuthenticated
                ? readingProgressPct > 0
                  ? `Continue Reading (${Math.round(readingProgressPct)}%)`
                  : 'Start Reading'
                : 'Start Reading (2-Page Preview)'}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShelfMenuOpen((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-subtle"
              >
                <span className="inline-flex items-center gap-2">
                  <BookMarked className="h-4 w-4 text-terracotta" />
                  {selectedShelf
                    ? SHELF_OPTIONS.find((s) => s.value === selectedShelf)?.label
                    : 'Add to List'}
                </span>
                <ChevronDown className="h-4 w-4 text-umber" />
              </button>

              {shelfMenuOpen && (
                <div className="absolute left-0 right-0 z-20 mt-1.5 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
                  {SHELF_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => void handleSelectShelf(opt.label, opt.value)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-subtle"
                    >
                      <span>{opt.label}</span>
                      {selectedShelf === opt.value && <Check className="h-3.5 w-3.5 text-forest" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isAuthenticated && (
              <button
                type="button"
                disabled={offline.downloading}
                onClick={() => void handleSaveOffline()}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                  offline.isSavedOffline
                    ? 'border-forest/30 bg-forest/10 text-forest hover:bg-forest/15'
                    : 'border-border bg-surface text-forest hover:bg-subtle'
                }`}
              >
                {offline.downloading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Downloading ({offline.progress}%)
                  </>
                ) : offline.isSavedOffline ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Saved Offline ✓
                    <Trash2 className="ml-1 h-3.5 w-3.5 opacity-60" />
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    Save for Offline
                  </>
                )}
              </button>
            )}
          </div>

          {(notice || offline.error) && (
            <p className="mt-3 rounded-xl border border-border bg-subtle p-3 text-xs text-umber">
              {offline.error || notice}
            </p>
          )}
        </div>

        {/* Right Column: Metadata, Synopsis, Reviews */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-subtle px-2.5 py-1 text-xs font-bold uppercase text-ink">
              {book.format}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-subtle px-2.5 py-1 text-xs font-medium text-umber">
              <Globe className="h-3.5 w-3.5" />
              English
            </span>
            {book.isKidsSafe && (
              <span className="rounded-md bg-amber/15 px-2.5 py-1 text-xs font-semibold text-amber">
                Kids Safe {book.ageGroup !== 'all' ? `• Ages ${book.ageGroup}` : ''}
              </span>
            )}
            {isTtsReady && (
              <span className="inline-flex items-center gap-1 rounded-md bg-forest/10 px-2.5 py-1 text-xs font-semibold text-forest">
                <Volume2 className="h-3.5 w-3.5" />
                Read-Aloud Ready
              </span>
            )}
          </div>

          <div className="mt-4">
            <h1 className="font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">
              {book.title}
            </h1>
            <p className="mt-2 text-base font-medium text-umber">by {book.author}</p>
          </div>

          {/* Stats Strip */}
          <div className="mt-5 flex flex-wrap items-center gap-5 border-y border-border py-3.5 text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Star className="h-4 w-4 fill-amber text-amber" />
              {book.stats?.averageRating > 0 ? book.stats.averageRating.toFixed(1) : 'New'}
              <span className="font-normal text-umber">
                ({book.stats?.ratingsCount || 0} ratings)
              </span>
            </span>
            {book.pageCount && <span className="text-umber">{book.pageCount} pages</span>}
            {readingTimeLabel && (
              <span className="inline-flex items-center gap-1 text-umber">
                <Clock className="h-3.5 w-3.5" />
                {readingTimeLabel}
              </span>
            )}
            <span className="text-umber">{book.stats?.readsCount || 0} reads</span>
            <span className="text-umber">
              {book.sourceType === 'public_domain' ? 'Public Domain' : 'Curated Library'}
            </span>
          </div>

          {/* Synopsis */}
          <div className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-umber">
              Synopsis
            </h2>
            <p className="mt-2.5 font-serif text-base leading-relaxed text-ink/90">
              {book.description || 'No synopsis has been provided for this book yet.'}
            </p>
          </div>

          {/* Categories & Tags */}
          {(book.categories?.length > 0 || book.tags?.length > 0) && (
            <div className="mt-6 flex flex-wrap gap-2">
              {book.categories?.map((cat) => (
                <Link
                  key={cat}
                  to={`/browse?category=${encodeURIComponent(cat)}`}
                  className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink transition hover:border-terracotta"
                >
                  {getCategoryMeta(cat).displayLabel}
                </Link>
              ))}
              {book.tags?.map((tag) => (
                <Link
                  key={tag}
                  to={`/browse?q=${encodeURIComponent(tag)}`}
                  className="rounded-full bg-subtle px-3 py-1 text-xs text-umber transition hover:text-ink"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}

          {/* Report Issue */}
          <div className="mt-6">
            <button
              type="button"
              onClick={handleReportIssue}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-umber transition hover:text-terracotta"
            >
              <Flag className="h-3.5 w-3.5" />
              Report an issue with this book
            </button>
          </div>

          {/* Ratings & Reviews Section */}
          <ReviewsSection
            bookId={book._id}
            onStatsUpdated={(stats) =>
              setBook((prev) => (prev ? { ...prev, stats: { ...prev.stats, ...stats } } : prev))
            }
          />
        </div>
      </div>

      {relatedBooks.length > 0 && (
        <section className="mt-14 border-t border-border pt-10">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-ink">
                More in {getCategoryMeta(book.categories[0]).label}
              </h2>
              <p className="mt-1 text-sm text-umber">
                Similar English reads you might enjoy next
              </p>
            </div>
            <Link
              to={`/browse?category=${encodeURIComponent(book.categories[0])}`}
              className="text-xs font-semibold text-terracotta hover:underline"
            >
              Explore category →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {relatedBooks.map((item) => (
              <BookCard key={item._id} book={item} />
            ))}
          </div>
        </section>
      )}

      <ReportBookModal
        open={reportOpen}
        bookId={book._id}
        bookTitle={book.title}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}
