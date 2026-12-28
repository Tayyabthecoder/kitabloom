import { FormEvent, useState } from 'react';
import { ArrowLeft, CheckCircle2, DownloadCloud, Loader2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { AdminGuard } from '@/components/admin/AdminGuard';
import { BOOK_CATEGORIES, type BookCategory } from '@/constants/categories';
import type { ApiEnvelope } from '@/types';

interface PublicDomainItem {
  provider: 'gutendex' | 'openlibrary';
  externalId: string;
  title: string;
  author: string;
  description: string;
  language: 'en';
  textDirection: 'ltr';
  format: 'epub' | 'pdf';
  categories: BookCategory[];
  tags: string[];
  coverUrl?: string;
  externalFileUrl?: string;
  hasDirectReadableFile: boolean;
}

function PublicDomainImportContent() {
  const [query, setQuery] = useState('');
  const [provider, setProvider] = useState<'gutendex' | 'openlibrary' | 'all'>('gutendex');
  const [results, setResults] = useState<PublicDomainItem[]>([]);
  const [draftCategories, setDraftCategories] = useState<Record<string, BookCategory[]>>({});
  const [draftKidsSafe, setDraftKidsSafe] = useState<Record<string, boolean>>({});
  const [searching, setSearching] = useState(false);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [importedKeys, setImportedKeys] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);

    try {
      const res = await apiClient.get<ApiEnvelope<PublicDomainItem[]>>('/admin/import/search', {
        params: { q: query.trim(), provider },
      });
      const items = res.data.data;
      setResults(items);

      const initialCategories: Record<string, BookCategory[]> = {};
      const initialKidsSafe: Record<string, boolean> = {};
      for (const item of items) {
        const key = `${item.provider}:${item.externalId}`;
        initialCategories[key] = item.categories;
        initialKidsSafe[key] = item.categories.includes('children-young-adult');
      }
      setDraftCategories(initialCategories);
      setDraftKidsSafe(initialKidsSafe);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Public domain search failed'));
    } finally {
      setSearching(false);
    }
  };

  const toggleItemCategory = (key: string, cat: BookCategory) => {
    setDraftCategories((prev) => {
      const current = prev[key] || [];
      const next = current.includes(cat)
        ? current.filter((c) => c !== cat)
        : [...current, cat];
      return {
        ...prev,
        [key]: next.length > 0 ? next : ['arts-literature-poetry'],
      };
    });
  };

  const handleImport = async (item: PublicDomainItem) => {
    const key = `${item.provider}:${item.externalId}`;
    setImportingKey(key);
    setError(null);

    try {
      const categories = draftCategories[key] || item.categories;
      const isKidsSafe = Boolean(draftKidsSafe[key]);
      await apiClient.post<ApiEnvelope<{ book: { _id: string } }>>('/admin/import/commit', {
        ...item,
        categories,
        isKidsSafe,
      });
      setImportedKeys((prev) => ({
        ...prev,
        [key]: 'Imported',
      }));
    } catch (err) {
      setError(getApiErrorMessage(err, `Failed to import "${item.title}"`));
    } finally {
      setImportingKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <Link
        to="/admin"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-umber hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Admin Dashboard
      </Link>

      <h1 className="font-display text-3xl font-semibold text-ink">
        Public Domain Catalog Importer
      </h1>
      <p className="mt-1 text-sm text-umber">
        Search Project Gutenberg (Gutendex) and Open Library for English titles, customize their
        categories, and import with one click.
      </p>

      <form
        onSubmit={handleSearch}
        className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-umber" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Jane Austen, Dickens, Fairy Tales..."
            className="w-full rounded-xl border border-border bg-paper py-2.5 pl-10 pr-4 text-sm text-ink focus:border-terracotta focus:outline-none"
          />
        </div>

        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value as 'gutendex' | 'openlibrary' | 'all')}
          className="rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
        >
          <option value="gutendex">Gutendex (Project Gutenberg)</option>
          <option value="openlibrary">Open Library</option>
          <option value="all">Both Sources</option>
        </select>

        <button
          type="submit"
          disabled={searching}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
        >
          {searching && <Loader2 className="h-4 w-4 animate-spin" />}
          Search
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-xl border border-terracotta/30 bg-terracotta/10 px-4 py-3 text-sm text-terracotta">
          {error}
        </div>
      )}

      <div className="mt-6 space-y-4">
        {results.map((item) => {
          const key = `${item.provider}:${item.externalId}`;
          const importedLabel = importedKeys[key];
          const isImporting = importingKey === key;
          const selectedCats = draftCategories[key] || item.categories;
          const kidsSafeChecked = Boolean(draftKidsSafe[key]);

          return (
            <div
              key={key}
              className="rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="flex items-start gap-4">
                  {item.coverUrl ? (
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      className="h-20 w-14 shrink-0 rounded-lg object-cover shadow-sm"
                    />
                  ) : (
                    <div className="flex h-20 w-14 shrink-0 items-center justify-center rounded-lg bg-subtle text-[10px] font-bold uppercase text-umber">
                      {item.format}
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-subtle px-2 py-0.5 text-[10px] font-bold uppercase text-ink">
                        {item.provider}
                      </span>
                      <span className="rounded bg-subtle px-2 py-0.5 text-[10px] font-semibold uppercase text-umber">
                        {item.format} • {item.language}
                      </span>
                      {!item.hasDirectReadableFile && (
                        <span className="rounded bg-amber/15 px-2 py-0.5 text-[10px] font-semibold text-amber">
                          Metadata only
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="text-xs font-medium text-umber">{item.author}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-umber">{item.description}</p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  {importedLabel ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-forest/15 px-4 py-2 text-xs font-semibold text-forest">
                      <CheckCircle2 className="h-4 w-4" />
                      {importedLabel}
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isImporting}
                        onClick={() => handleImport(item)}
                        className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
                      >
                        {isImporting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <DownloadCloud className="h-3.5 w-3.5" />
                        )}
                        Import to Catalog
                      </button>

                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink">
                        <input
                          type="checkbox"
                          checked={kidsSafeChecked}
                          onChange={(e) =>
                            setDraftKidsSafe((prev) => ({ ...prev, [key]: e.target.checked }))
                          }
                          className="h-3.5 w-3.5 accent-terracotta"
                        />
                        Kids Safe
                      </label>
                    </>
                  )}
                </div>
              </div>

              {!importedLabel && (
                <div className="mt-3 border-t border-border/70 pt-3">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-umber">
                    Categories before import
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {BOOK_CATEGORIES.map((cat) => {
                      const active = selectedCats.includes(cat.value);
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => toggleItemCategory(key, cat.value)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                            active
                              ? 'border-terracotta bg-terracotta text-white'
                              : 'border-border bg-paper text-umber hover:border-terracotta hover:text-ink'
                          }`}
                        >
                          <span aria-hidden="true">{cat.emoji}</span>
                          <span>{cat.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PublicDomainImportPage() {
  return (
    <AdminGuard>
      <PublicDomainImportContent />
    </AdminGuard>
  );
}
