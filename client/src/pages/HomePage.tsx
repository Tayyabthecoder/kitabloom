import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, GraduationCap, Search, Sparkles, Star } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { BookCard } from '@/components/common/BookCard';
import { BookCover } from '@/components/common/BookCover';
import { BOOK_CATEGORIES } from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { useKidsMode } from '@/context/KidsModeContext';
import type { ApiEnvelope, Book, BookShelves, UserLibraryEntry } from '@/types';

const FEATURED_HERO_SLUGS = new Set([
  'fiction',
  'science-mathematics',
  'technology-computer-science',
  'psychology-philosophy',
  'children-young-adult',
]);

interface CategoryCountItem {
  value: string;
  label: string;
  emoji: string;
  count: number;
}

interface ShelfSectionProps {
  title: string;
  subtitle: string;
  viewAllTo: string;
  books: Book[];
  kidsAccent?: boolean;
}

function ShelfSection({
  title,
  subtitle,
  viewAllTo,
  books,
  kidsAccent = false,
}: ShelfSectionProps) {
  if (books.length === 0) return null;

  return (
    <section className="py-8">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            {title}
          </h2>
          <p className="mt-1 text-sm text-umber">{subtitle}</p>
        </div>
        <Link
          to={viewAllTo}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-terracotta transition hover:gap-2"
        >
          View all
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 md:grid-cols-4 lg:grid-cols-4">
        {books.slice(0, 8).map((book) => (
          <div key={book._id} className="w-[46%] shrink-0 sm:w-auto">
            <BookCard book={book} kidsAccent={kidsAccent} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function HomePage() {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const { isKidsMode } = useKidsMode();
  const [shelves, setShelves] = useState<BookShelves | null>(null);
  const [categoryCounts, setCategoryCounts] = useState<CategoryCountItem[]>(
    BOOK_CATEGORIES.map((c) => ({ value: c.value, label: c.label, emoji: c.emoji, count: 0 })),
  );
  const [continueReading, setContinueReading] = useState<UserLibraryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroQuery, setHeroQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      setContinueReading([]);
      return;
    }
    apiClient
      .get<ApiEnvelope<UserLibraryEntry[]>>('/library?shelf=currently_reading')
      .then((res) => setContinueReading(res.data.data.slice(0, 4)))
      .catch(() => setContinueReading([]));
  }, [isAuthenticated]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiClient.get<ApiEnvelope<BookShelves>>('/books/shelves'),
      apiClient.get<ApiEnvelope<CategoryCountItem[]>>('/books/categories').catch(() => null),
    ])
      .then(([shelvesRes, categoriesRes]) => {
        if (!active) return;
        setShelves(shelvesRes.data.data);
        if (categoriesRes?.data?.data) {
          setCategoryCounts(categoriesRes.data.data);
        }
        setError(null);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Could not load library shelves'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroQuery.trim()) params.set('q', heroQuery.trim());
    if (isKidsMode) params.set('isKidsSafe', 'true');
    navigate(`/browse${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6">
      {/* Editorial Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-10 shadow-sm sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-terracotta/5 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-56 w-56 rounded-full bg-forest/5 blur-2xl" />

        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-terracotta">
            <Sparkles className="h-3.5 w-3.5" />
            Free English E-Library
          </span>

          <h1 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            Free English books for curious minds.
          </h1>

          <p className="mt-4 max-w-2xl font-serif text-base leading-relaxed text-umber sm:text-lg">
            Discover timeless fiction, literary classics, self-help, and safe kids stories. Read
            comfortably in Paper, Sepia, or Night mode.
          </p>

          {/* Hero Search */}
          <form onSubmit={handleHeroSearch} className="mt-7 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-umber" />
              <input
                type="search"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder="Search by title, author, or topic..."
                className="w-full rounded-2xl border border-border bg-paper py-3.5 pl-11 pr-4 text-sm text-ink placeholder:text-umber/70 focus:border-terracotta focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-2xl bg-terracotta px-6 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
            >
              Search Library
            </button>
          </form>

          {/* Quick Jump Category Chips */}
          {!isKidsMode && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {BOOK_CATEGORIES.filter((cat) => FEATURED_HERO_SLUGS.has(cat.value)).map((cat) => (
                <Link
                  key={cat.value}
                  to={`/browse?category=${cat.value}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-terracotta hover:text-terracotta"
                >
                  <span aria-hidden="true">{cat.emoji}</span>
                  <span>{cat.label}</span>
                </Link>
              ))}
              <a
                href="#explore-categories"
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-3 py-1.5 text-xs font-medium text-umber transition hover:border-terracotta hover:text-terracotta"
              >
                All 14 categories
                <ArrowRight className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Continue Reading Strip */}
      {isAuthenticated && user ? (
        continueReading.length > 0 ? (
          <section className="mt-8 rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">Continue Reading</h2>
              <Link
                to="/library"
                className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
              >
                My Library
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {continueReading.map((entry) => {
                const book = entry.bookId as Book;
                const pct = entry.progress?.percentage || 0;
                return (
                  <Link
                    key={entry._id}
                    to={`/read/${book._id}`}
                    className="flex items-center gap-3 rounded-xl border border-border bg-paper p-3 transition hover:border-terracotta/50"
                  >
                    <div className="w-12 shrink-0">
                      <BookCover book={book} size="sm" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-semibold text-ink">
                        {book.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-umber">
                        {pct}% {book.format === 'pdf' && entry.progress?.pdfPage ? `• Page ${entry.progress.pdfPage}` : ''}
                      </p>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle">
                        <div className="h-full bg-terracotta" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="mt-8 rounded-2xl border border-border bg-subtle/70 p-5 sm:flex sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-terracotta/15 text-terracotta">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  Welcome back, {user.name}
                </h2>
                <p className="text-xs text-umber">
                  Your reading shelves, bookmarks, and preferences ({user.preferences.readerTheme}{' '}
                  mode) stay synced across devices.
                </p>
              </div>
            </div>
            <Link
              to="/library"
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-sm transition hover:text-terracotta sm:mt-0"
            >
              Open My Library
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        )
      ) : (
        <section className="mt-8 rounded-2xl border border-border bg-subtle/70 p-5 sm:flex sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest/15 text-forest">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Preview any book free, unlock full reading in seconds
              </h2>
              <p className="text-xs text-umber">
                Create a free account to read unlimited books, save highlights, and download for
                offline reading.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95 sm:mt-0"
          >
            <Star className="h-3.5 w-3.5" />
            Join Free
          </button>
        </section>
      )}

      {/* Loading / Error States */}
      {loading && (
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-[2/3] animate-pulse rounded-xl border border-border bg-subtle"
            />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="mt-8 rounded-2xl border border-terracotta/30 bg-terracotta/10 p-5 text-sm text-terracotta">
          {error}
        </div>
      )}

      {/* Curated Shelves */}
      {shelves && !loading && (
        <div className="mt-4 divide-y divide-border/70">
          {!isKidsMode && (
            <>
              <ShelfSection
                title="Trending & Top Rated"
                subtitle="Popular reads loved by the Kitabloom community"
                viewAllTo="/browse?sort=popular"
                books={shelves.trending}
              />

              <ShelfSection
                title="Recently Added"
                subtitle="Fresh English titles added to the Kitabloom catalog"
                viewAllTo="/browse?sort=newest"
                books={shelves.recentlyAdded}
              />
            </>
          )}

          <ShelfSection
            title="Kids Corner"
            subtitle="Safe, joyful stories curated for young readers"
            viewAllTo="/browse?isKidsSafe=true"
            books={shelves.kidsCorner}
            kidsAccent
          />

          {!isKidsMode && (
            <section id="explore-categories" className="py-8">
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink">
                    Explore by Category
                  </h2>
                  <p className="mt-1 text-sm text-umber">
                    Browse all 14 curated English subject shelves
                  </p>
                </div>
                <Link
                  to="/browse"
                  className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-terracotta transition hover:gap-2"
                >
                  Browse all
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {categoryCounts.map((cat) => (
                  <Link
                    key={cat.value}
                    to={`/browse?category=${encodeURIComponent(cat.value)}`}
                    className="group flex items-center gap-3 rounded-2xl border border-border bg-surface p-3.5 transition hover:border-terracotta/60 hover:shadow-sm"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-lg"
                    >
                      {cat.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-xs font-semibold text-ink transition group-hover:text-terracotta">
                        {cat.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-umber">
                        {cat.count} {cat.count === 1 ? 'book' : 'books'}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
