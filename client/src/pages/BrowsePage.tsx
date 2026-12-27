import { useEffect, useMemo, useState } from 'react';
import {
  Filter,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { BookCard } from '@/components/common/BookCard';
import { BookListRow } from '@/components/common/BookListRow';
import { useKidsMode } from '@/context/KidsModeContext';
import type { ApiEnvelope, Book, BookFormat, BookLanguage, BookSourceType, PaginationMeta } from '@/types';

const CATEGORY_OPTIONS = [
  { label: 'All Categories', value: '' },
  { label: 'Fiction', value: 'fiction' },
  { label: 'Urdu Literature', value: 'urdu-literature' },
  { label: 'Textbooks & Notes', value: 'textbooks' },
  { label: 'Self-Help', value: 'self-help' },
  { label: 'Kids', value: 'kids' },
];

export function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isKidsMode } = useKidsMode();

  const [books, setBooks] = useState<Book[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const language = (searchParams.get('language') as BookLanguage | '') || '';
  const category = searchParams.get('category') || '';
  const format = (searchParams.get('format') as BookFormat | '') || '';
  const sourceType = (searchParams.get('sourceType') as BookSourceType | '') || '';
  const isKidsSafeParam = searchParams.get('isKidsSafe') === 'true' || isKidsMode;
  const sort = (searchParams.get('sort') as 'newest' | 'popular' | 'top_rated') || 'newest';
  const page = Number(searchParams.get('page')) || 1;
  const view = searchParams.get('view') === 'list' ? 'list' : 'grid';

  const [searchDraft, setSearchDraft] = useState(q);

  useEffect(() => {
    setSearchDraft(q);
  }, [q]);

  const updateParam = (key: string, value: string | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      if (key !== 'page' && key !== 'view') {
        next.set('page', '1');
      }
      return next;
    });
  };

  const clearAllFilters = () => {
    const next = new URLSearchParams();
    if (view === 'list') next.set('view', 'list');
    if (isKidsMode) next.set('isKidsSafe', 'true');
    setSearchDraft('');
    setSearchParams(next);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchDraft.trim() !== q) {
        updateParam('q', searchDraft.trim() || null);
      }
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const params: Record<string, string | number | boolean> = {
      sort,
      page,
      limit: 12,
    };
    if (q) params.q = q;
    if (language) params.language = language;
    if (category) params.category = category;
    if (format) params.format = format;
    if (sourceType) params.sourceType = sourceType;
    if (isKidsSafeParam) params.isKidsSafe = true;

    apiClient
      .get<ApiEnvelope<Book[]>>('/books', { params })
      .then((res) => {
        if (!active) return;
        setBooks(res.data.data);
        if (res.data.meta) setMeta(res.data.meta);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to load catalog'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, language, category, format, sourceType, isKidsSafeParam, sort, page]);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string }> = [];
    if (q) chips.push({ key: 'q', label: `Search: "${q}"` });
    if (language) chips.push({ key: 'language', label: `Language: ${language.toUpperCase()}` });
    if (category) chips.push({ key: 'category', label: `Category: ${category}` });
    if (format) chips.push({ key: 'format', label: `Format: ${format.toUpperCase()}` });
    if (sourceType) {
      chips.push({
        key: 'sourceType',
        label: sourceType === 'public_domain' ? 'Public Domain' : 'Curated Uploads',
      });
    }
    if (isKidsSafeParam && !isKidsMode) {
      chips.push({ key: 'isKidsSafe', label: 'Kids Safe Only' });
    }
    return chips;
  }, [q, language, category, format, sourceType, isKidsSafeParam, isKidsMode]);

  const filterSidebarContent = (
    <div className="space-y-6">
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-umber">
          Search
        </label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-umber" />
          <input
            type="search"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Title, author, tags..."
            className="w-full rounded-xl border border-border bg-paper py-2 pl-9 pr-3 text-sm text-ink focus:border-terracotta focus:outline-none"
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-umber">Language</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            { label: 'All', value: '' },
            { label: 'English', value: 'en' },
            { label: 'Urdu (RTL)', value: 'ur' },
            { label: 'Other', value: 'other' },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => updateParam('language', opt.value || null)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                language === opt.value
                  ? 'border-terracotta bg-terracotta text-white'
                  : 'border-border bg-paper text-ink hover:bg-subtle'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label
          htmlFor="filter-category"
          className="block text-xs font-semibold uppercase tracking-wider text-umber"
        >
          Category
        </label>
        <select
          id="filter-category"
          value={category}
          onChange={(e) => updateParam('category', e.target.value || null)}
          className="mt-2 w-full rounded-xl border border-border bg-paper px-3 py-2 text-sm text-ink focus:border-terracotta focus:outline-none"
        >
          {CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.label} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-umber">Format</p>
        <div className="mt-2 flex gap-2">
          {[
            { label: 'All', value: '' },
            { label: 'PDF', value: 'pdf' },
            { label: 'EPUB', value: 'epub' },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => updateParam('format', opt.value || null)}
              className={`flex-1 rounded-lg border py-1.5 text-xs font-medium transition ${
                format === opt.value
                  ? 'border-terracotta bg-terracotta text-white'
                  : 'border-border bg-paper text-ink hover:bg-subtle'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-umber">Source</p>
        <div className="mt-2 space-y-1.5">
          {[
            { label: 'All Sources', value: '' },
            { label: 'Curated Uploads', value: 'r2_upload' },
            { label: 'Public Domain', value: 'public_domain' },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => updateParam('sourceType', opt.value || null)}
              className={`block w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                sourceType === opt.value
                  ? 'bg-terracotta/15 text-terracotta'
                  : 'text-ink hover:bg-subtle'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {!isKidsMode && (
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-paper px-3.5 py-2.5">
          <span className="text-xs font-semibold text-ink">Kids Safe Only</span>
          <input
            type="checkbox"
            checked={isKidsSafeParam}
            onChange={(e) => updateParam('isKidsSafe', e.target.checked ? 'true' : null)}
            className="h-4 w-4 accent-terracotta"
          />
        </label>
      )}

      {activeChips.length > 0 && (
        <button
          type="button"
          onClick={clearAllFilters}
          className="w-full rounded-xl border border-border py-2 text-xs font-semibold text-umber transition hover:bg-subtle hover:text-ink"
        >
          Reset All Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">Browse Library</h1>
          <p className="mt-1 text-sm text-umber">
            Explore {meta.total} curated books across English, Urdu (RTL), study guides &amp; kids
            stories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Mobile Filter Trigger */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>

          {/* Sort Dropdown */}
          <select
            aria-label="Sort books"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink focus:border-terracotta focus:outline-none"
          >
            <option value="newest">Newest Added</option>
            <option value="popular">Most Popular</option>
            <option value="top_rated">Highest Rated</option>
          </select>

          {/* Grid / List View Toggle */}
          <div className="inline-flex rounded-xl border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => updateParam('view', 'grid')}
              aria-label="Grid view"
              className={`rounded-lg p-1.5 transition ${
                view === 'grid' ? 'bg-terracotta text-white' : 'text-umber hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => updateParam('view', 'list')}
              aria-label="List view"
              className={`rounded-lg p-1.5 transition ${
                view === 'list' ? 'bg-terracotta text-white' : 'text-umber hover:text-ink'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 h-full w-80 max-w-full overflow-y-auto bg-surface p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display text-lg font-semibold text-ink">
                <Filter className="h-4 w-4 text-terracotta" />
                Filters
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-full p-1.5 text-umber hover:bg-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterSidebarContent}
          </div>
        </div>
      )}

      <div className="flex gap-8">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-24 rounded-2xl border border-border bg-surface p-5">
            {filterSidebarContent}
          </div>
        </aside>

        {/* Main Content */}
        <div className="min-w-0 flex-1">
          {activeChips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => updateParam(chip.key, null)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink transition hover:border-terracotta"
                >
                  {chip.label}
                  <X className="h-3 w-3 text-umber" />
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[2/3] animate-pulse rounded-xl border border-border bg-subtle"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-terracotta/30 bg-terracotta/10 p-6 text-sm text-terracotta">
              {error}
            </div>
          ) : books.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-12 text-center">
              <p className="font-display text-xl font-semibold text-ink">No matching books found</p>
              <p className="mt-2 text-sm text-umber">
                Try clearing a filter or searching with another keyword.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-5 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
              >
                Reset Filters
              </button>
            </div>
          ) : view === 'list' ? (
            <div className="space-y-3">
              {books.map((book) => (
                <BookListRow key={book._id} book={book} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {books.map((book) => (
                <BookCard key={book._id} book={book} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {meta.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateParam('page', String(page - 1))}
                className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-medium text-umber">
                Page {meta.page} of {meta.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => updateParam('page', String(page + 1))}
                className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
