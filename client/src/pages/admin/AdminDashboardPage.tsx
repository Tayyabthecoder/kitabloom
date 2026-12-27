import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  DownloadCloud,
  Edit3,
  Flag,
  HardDrive,
  Plus,
  Search,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { AdminGuard } from '@/components/admin/AdminGuard';
import type { ApiEnvelope, Book, PaginationMeta } from '@/types';

interface AdminStats {
  totalBooks: number;
  publishedBooks: number;
  totalUsers: number;
  openReports: number;
  totalStorageBytes: number;
  r2Configured: boolean;
}

interface AdminReport {
  _id: string;
  reason: string;
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  createdAt: string;
  bookId?: {
    _id: string;
    title: string;
    slug: string;
    format: string;
    status: string;
  };
  reportedBy?: {
    name: string;
    email: string;
  };
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function AdminDashboardContent() {
  const [tab, setTab] = useState<'books' | 'reports'>('books');
  const [stats, setStats] = useState<AdminStats | null>(null);

  const [books, setBooks] = useState<Book[]>([]);
  const [booksMeta, setBooksMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [bookQuery, setBookQuery] = useState('');
  const [bookStatus, setBookStatus] = useState<string>('');
  const [booksLoading, setBooksLoading] = useState(true);

  const [reports, setReports] = useState<AdminReport[]>([]);
  const [reportStatus, setReportStatus] = useState<'open' | 'resolved' | 'dismissed' | ''>('open');
  const [reportsLoading, setReportsLoading] = useState(false);

  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await apiClient.get<ApiEnvelope<AdminStats>>('/admin/stats');
      setStats(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load admin stats'));
    }
  }, []);

  const loadBooks = useCallback(
    async (page = 1) => {
      setBooksLoading(true);
      try {
        const res = await apiClient.get<ApiEnvelope<Book[]>>('/admin/books', {
          params: {
            page,
            limit: 15,
            ...(bookQuery.trim() ? { q: bookQuery.trim() } : {}),
            ...(bookStatus ? { status: bookStatus } : {}),
          },
        });
        setBooks(res.data.data);
        if (res.data.meta) setBooksMeta(res.data.meta);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load books'));
      } finally {
        setBooksLoading(false);
      }
    },
    [bookQuery, bookStatus],
  );

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<AdminReport[]>>('/admin/reports', {
        params: {
          ...(reportStatus ? { status: reportStatus } : {}),
          limit: 30,
        },
      });
      setReports(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load reports'));
    } finally {
      setReportsLoading(false);
    }
  }, [reportStatus]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    void loadBooks(1);
  }, [loadBooks]);

  useEffect(() => {
    if (tab === 'reports') {
      void loadReports();
    }
  }, [tab, loadReports]);

  const handleToggleStatus = async (book: Book) => {
    const nextStatus = book.status === 'published' ? 'draft' : 'published';
    try {
      await apiClient.patch(`/admin/books/${book._id}`, { status: nextStatus });
      setBanner(`"${book.title}" marked as ${nextStatus}.`);
      await Promise.all([loadBooks(booksMeta.page), loadStats()]);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleDeleteBook = async (book: Book) => {
    if (!window.confirm(`Delete "${book.title}" and remove its R2 files permanently?`)) return;
    try {
      await apiClient.delete(`/admin/books/${book._id}`);
      setBanner(`Deleted "${book.title}".`);
      await Promise.all([loadBooks(booksMeta.page), loadStats()]);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete book'));
    }
  };

  const handleReportAction = async (
    reportId: string,
    status: 'resolved' | 'dismissed',
  ) => {
    const resolutionNote = window.prompt(`Optional resolution note (${status}):`) || undefined;
    try {
      await apiClient.patch(`/admin/reports/${reportId}`, { status, resolutionNote });
      setBanner(`Report marked as ${status}.`);
      await Promise.all([loadReports(), loadStats()]);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update report'));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-terracotta">
            Kitabloom Curator Workspace
          </span>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">Admin Dashboard</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/admin/import"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-subtle"
          >
            <DownloadCloud className="h-4 w-4 text-forest" />
            Import Public Domain
          </Link>
          <Link
            to="/admin/books/new"
            className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Upload Book
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-umber">
              <span className="text-xs font-semibold uppercase">Catalog Books</span>
              <BookOpen className="h-4 w-4 text-terracotta" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink">{stats.totalBooks}</p>
            <p className="mt-0.5 text-xs text-umber">{stats.publishedBooks} published live</p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-umber">
              <span className="text-xs font-semibold uppercase">Readers</span>
              <Users className="h-4 w-4 text-forest" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink">{stats.totalUsers}</p>
            <p className="mt-0.5 text-xs text-umber">Registered accounts</p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-umber">
              <span className="text-xs font-semibold uppercase">R2 Storage</span>
              <HardDrive className="h-4 w-4 text-terracotta" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink">
              {formatBytes(stats.totalStorageBytes)}
            </p>
            <p className="mt-0.5 text-xs text-umber">
              {stats.r2Configured ? 'R2 Connected ✓' : 'R2 Env Not Configured'}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-umber">
              <span className="text-xs font-semibold uppercase">Open Reports</span>
              <Flag className="h-4 w-4 text-amber" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink">{stats.openReports}</p>
            <button
              type="button"
              onClick={() => setTab('reports')}
              className="mt-0.5 text-xs font-semibold text-terracotta hover:underline"
            >
              Review moderation queue →
            </button>
          </div>
        </div>
      )}

      {banner && (
        <div className="mt-5 rounded-xl border border-forest/30 bg-forest/10 px-4 py-3 text-sm font-medium text-forest">
          {banner}
        </div>
      )}

      {error && (
        <div className="mt-5 rounded-xl border border-terracotta/30 bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-8 flex items-center gap-2 border-b border-border">
        <button
          type="button"
          onClick={() => setTab('books')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'books'
              ? 'border-terracotta text-terracotta'
              : 'border-transparent text-umber hover:text-ink'
          }`}
        >
          Catalog Books
        </button>
        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'reports'
              ? 'border-terracotta text-terracotta'
              : 'border-transparent text-umber hover:text-ink'
          }`}
        >
          Reports Queue {stats && stats.openReports > 0 ? `(${stats.openReports})` : ''}
        </button>
      </div>

      {/* Books Tab */}
      {tab === 'books' && (
        <div className="mt-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-umber" />
              <input
                type="search"
                value={bookQuery}
                onChange={(e) => setBookQuery(e.target.value)}
                placeholder="Search title, author..."
                className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-3 text-sm text-ink focus:border-terracotta focus:outline-none"
              />
            </div>

            <select
              value={bookStatus}
              onChange={(e) => setBookStatus(e.target.value)}
              className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink"
            >
              <option value="">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-subtle/60 text-xs uppercase text-umber">
                <tr>
                  <th className="px-4 py-3">Book</th>
                  <th className="px-4 py-3">Lang / Format</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {booksLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-umber">
                      Loading catalog...
                    </td>
                  </tr>
                ) : books.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-umber">
                      No books match your filters.
                    </td>
                  </tr>
                ) : (
                  books.map((book) => (
                    <tr key={book._id} className="hover:bg-subtle/30">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{book.title}</p>
                        <p className="text-xs text-umber">{book.author}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="rounded bg-subtle px-2 py-0.5 text-[11px] font-semibold uppercase text-ink">
                            {book.language} ({book.textDirection})
                          </span>
                          <span className="rounded bg-subtle px-2 py-0.5 text-[11px] font-semibold uppercase text-umber">
                            {book.format}
                          </span>
                          {book.isKidsSafe && (
                            <span className="rounded bg-amber/15 px-2 py-0.5 text-[11px] font-semibold text-amber">
                              Kids
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-umber">
                        {book.sourceType === 'public_domain' ? 'Public Domain' : 'R2 Upload'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(book)}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            book.status === 'published'
                              ? 'bg-forest/15 text-forest'
                              : 'bg-subtle text-umber'
                          }`}
                        >
                          {book.status}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/admin/books/${book._id}/edit`}
                            className="rounded-lg border border-border p-1.5 text-umber hover:bg-subtle hover:text-ink"
                            title="Edit book"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteBook(book)}
                            className="rounded-lg border border-border p-1.5 text-umber hover:border-terracotta/40 hover:text-terracotta"
                            title="Delete book"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {booksMeta.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-end gap-3 text-xs">
              <button
                type="button"
                disabled={booksMeta.page <= 1}
                onClick={() => void loadBooks(booksMeta.page - 1)}
                className="rounded-lg border border-border bg-surface px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Prev
              </button>
              <span className="text-umber">
                Page {booksMeta.page} of {booksMeta.totalPages}
              </span>
              <button
                type="button"
                disabled={booksMeta.page >= booksMeta.totalPages}
                onClick={() => void loadBooks(booksMeta.page + 1)}
                className="rounded-lg border border-border bg-surface px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Reports Tab */}
      {tab === 'reports' && (
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <select
              value={reportStatus}
              onChange={(e) =>
                setReportStatus(e.target.value as 'open' | 'resolved' | 'dismissed' | '')
              }
              className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink"
            >
              <option value="open">Open Reports</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
              <option value="">All Reports</option>
            </select>
          </div>

          {reportsLoading ? (
            <p className="py-8 text-center text-sm text-umber">Loading moderation queue...</p>
          ) : reports.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-umber">
              No reports in this queue.
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((report) => (
                <div
                  key={report._id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-terracotta/15 px-2 py-0.5 text-xs font-semibold text-terracotta">
                        {report.reason.replace(/_/g, ' ')}
                      </span>
                      <span className="rounded-md bg-subtle px-2 py-0.5 text-xs font-medium text-umber">
                        {report.status}
                      </span>
                    </div>
                    <p className="mt-2 font-semibold text-ink">
                      {report.bookId ? (
                        <Link
                          to={`/books/${report.bookId.slug}`}
                          className="hover:text-terracotta hover:underline"
                        >
                          {report.bookId.title}
                        </Link>
                      ) : (
                        'Deleted Book'
                      )}
                    </p>
                    {report.details && <p className="mt-1 text-sm text-umber">{report.details}</p>}
                    <p className="mt-1.5 text-xs text-umber">
                      Reported by {report.reportedBy?.name || 'Reader'} ({report.reportedBy?.email})
                    </p>
                  </div>

                  {report.status === 'open' && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReportAction(report._id, 'resolved')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportAction(report._id, 'dismissed')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-umber hover:bg-subtle hover:text-ink"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function AdminDashboardPage() {
  return (
    <AdminGuard>
      <AdminDashboardContent />
    </AdminGuard>
  );
}
