import { DragEvent, FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileUp,
  ImagePlus,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { AdminGuard } from '@/components/admin/AdminGuard';
import type { AgeGroup, ApiEnvelope, Book, BookFormat, BookLanguage, TextDirection } from '@/types';
import { extractBookMetadata } from '@/utils/bookMetadataExtractor';
import { uploadFileToR2 } from '@/utils/r2Upload';

interface DuplicateMatch {
  _id: string;
  title: string;
  slug: string;
  author: string;
  format: string;
  status: string;
}

function AdminBookFormContent() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<BookLanguage>('en');
  const [textDirection, setTextDirection] = useState<TextDirection>('ltr');
  const [format, setFormat] = useState<BookFormat>('pdf');
  const [categoriesInput, setCategoriesInput] = useState('fiction');
  const [tagsInput, setTagsInput] = useState('');
  const [isKidsSafe, setIsKidsSafe] = useState(false);
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('all');
  const [pageCount, setPageCount] = useState<string>('');
  const [status, setStatus] = useState<'published' | 'draft' | 'archived'>('published');

  const [bookFile, setBookFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [existingStorage, setExistingStorage] = useState<Book['storage']>({});

  const [extracting, setExtracting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [bookProgress, setBookProgress] = useState<number>(0);
  const [coverProgress, setCoverProgress] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<ApiEnvelope<Book>>(`/admin/books/${id}`)
      .then((res) => {
        const b = res.data.data;
        setTitle(b.title);
        setAuthor(b.author);
        setDescription(b.description || '');
        setLanguage(b.language);
        setTextDirection(b.textDirection);
        setFormat(b.format);
        setCategoriesInput(b.categories.join(', '));
        setTagsInput(b.tags.join(', '));
        setIsKidsSafe(b.isKidsSafe);
        setAgeGroup(b.ageGroup);
        setPageCount(b.pageCount ? String(b.pageCount) : '');
        setStatus(b.status);
        setExistingStorage(b.storage || {});
        if (b.storage?.coverUrl) setCoverPreviewUrl(b.storage.coverUrl);
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load book')));
  }, [id]);

  // Auto-sync RTL when Urdu is selected
  const handleLanguageChange = (nextLang: BookLanguage) => {
    setLanguage(nextLang);
    setTextDirection(nextLang === 'ur' ? 'rtl' : 'ltr');
  };

  // Debounced duplicate check
  useEffect(() => {
    if (!title.trim() || !author.trim()) {
      setDuplicates([]);
      return;
    }

    const timer = window.setTimeout(() => {
      apiClient
        .get<ApiEnvelope<{ isDuplicate: boolean; matches: DuplicateMatch[] }>>(
          '/admin/books/check-duplicate',
          {
            params: {
              title: title.trim(),
              author: author.trim(),
              ...(id ? { excludeId: id } : {}),
            },
          },
        )
        .then((res) => setDuplicates(res.data.data.matches))
        .catch(() => setDuplicates([]));
    }, 400);

    return () => window.clearTimeout(timer);
  }, [title, author, id]);

  const handleSelectedBookFile = async (file: File) => {
    setError(null);
    setBookFile(file);
    setExtracting(true);

    try {
      const meta = await extractBookMetadata(file);
      setFormat(meta.format);
      if (meta.title && !title.trim()) setTitle(meta.title);
      if (meta.author && !author.trim()) setAuthor(meta.author);
      if (meta.description && !description.trim()) setDescription(meta.description);
      if (meta.language) handleLanguageChange(meta.language);
      if (meta.pageCount) setPageCount(String(meta.pageCount));
      if (meta.coverFile) {
        setCoverFile(meta.coverFile);
        setCoverPreviewUrl(meta.coverPreviewUrl || null);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to extract metadata from file'));
    } finally {
      setExtracting(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleSelectedBookFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      let nextStorage = { ...existingStorage };

      if (bookFile) {
        const uploadedBook = await uploadFileToR2({
          kind: format,
          file: bookFile,
          onProgress: setBookProgress,
        });
        nextStorage.fileKey = uploadedBook.objectKey;
        nextStorage.fileSizeBytes = uploadedBook.fileSizeBytes;
      }

      if (coverFile) {
        const uploadedCover = await uploadFileToR2({
          kind: 'cover',
          file: coverFile,
          onProgress: setCoverProgress,
        });
        nextStorage.coverKey = uploadedCover.objectKey;
        if (uploadedCover.publicUrl) {
          nextStorage.coverUrl = uploadedCover.publicUrl;
        }
      }

      const categories = categoriesInput
        .split(',')
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      const payload = {
        title: title.trim(),
        author: author.trim(),
        description: description.trim(),
        language,
        textDirection,
        format,
        categories,
        tags,
        isKidsSafe,
        ageGroup,
        pageCount: pageCount ? Number(pageCount) : undefined,
        status,
        sourceType: 'r2_upload' as const,
        storage: nextStorage,
      };

      if (isEditing && id) {
        await apiClient.patch(`/admin/books/${id}`, payload);
      } else {
        await apiClient.post('/admin/books', payload);
      }

      navigate('/admin');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save book'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6">
      <Link
        to="/admin"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-umber hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Admin Dashboard
      </Link>

      <h1 className="font-display text-3xl font-semibold text-ink">
        {isEditing ? 'Edit Book Metadata' : 'Upload Book to Cloudflare R2'}
      </h1>
      <p className="mt-1 text-sm text-umber">
        Drop a PDF or EPUB to auto-extract cover &amp; page count and stream directly to R2.
      </p>

      {duplicates.length > 0 && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber/40 bg-amber/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
          <div>
            <p className="font-semibold text-ink">Possible Duplicate Book Found</p>
            <p className="mt-0.5 text-xs text-umber">
              A book with the same title and author already exists in the catalog:
            </p>
            <ul className="mt-1.5 space-y-1 text-xs">
              {duplicates.map((d) => (
                <li key={d._id}>
                  <Link
                    to={`/books/${d.slug}`}
                    className="font-semibold text-terracotta hover:underline"
                  >
                    {d.title} ({d.format.toUpperCase()} • {d.status})
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-5 rounded-xl border border-terracotta/30 bg-terracotta/10 px-4 py-3 text-sm text-terracotta">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {/* Dropzone + Cover Preview */}
        <div className="grid gap-6 rounded-2xl border border-border bg-surface p-6 md:grid-cols-[1fr,200px]">
          <div>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
                dragOver
                  ? 'border-terracotta bg-terracotta/5'
                  : 'border-border bg-paper hover:border-terracotta/60'
              }`}
            >
              <input
                type="file"
                accept=".pdf,.epub,application/pdf,application/epub+zip"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleSelectedBookFile(f);
                }}
              />
              {extracting ? (
                <Loader2 className="h-8 w-8 animate-spin text-terracotta" />
              ) : (
                <FileUp className="h-8 w-8 text-terracotta" />
              )}
              <p className="mt-3 text-sm font-semibold text-ink">
                {bookFile
                  ? bookFile.name
                  : isEditing && existingStorage?.fileKey
                    ? `Current file: ${existingStorage.fileKey.split('/').pop()}`
                    : 'Drop PDF or EPUB here, or click to select'}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-umber">
                <Sparkles className="h-3.5 w-3.5 text-amber" />
                Auto-extracts cover image &amp; page count in browser
              </p>
            </label>

            {bookProgress > 0 && (
              <div className="mt-3">
                <div className="flex justify-between text-xs text-umber">
                  <span>Book R2 Upload</span>
                  <span>{bookProgress}%</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-subtle">
                  <div
                    className="h-full bg-terracotta transition-all"
                    style={{ width: `${bookProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center">
            <div className="flex aspect-[2/3] w-36 items-center justify-center overflow-hidden rounded-xl border border-border bg-paper">
              {coverPreviewUrl ? (
                <img
                  src={coverPreviewUrl}
                  alt="Cover preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImagePlus className="h-7 w-7 text-umber" />
              )}
            </div>
            <label className="mt-2.5 cursor-pointer text-xs font-semibold text-terracotta hover:underline">
              {coverFile || coverPreviewUrl ? 'Replace cover' : 'Upload custom cover'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setCoverFile(f);
                    setCoverPreviewUrl(URL.createObjectURL(f));
                  }
                }}
              />
            </label>
            {coverProgress > 0 && (
              <span className="mt-1 text-[11px] text-forest">Cover: {coverProgress}%</span>
            )}
          </div>
        </div>

        {/* Metadata Fields */}
        <div className="grid gap-4 rounded-2xl border border-border bg-surface p-6 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Title *</label>
            <input
              type="text"
              required
              dir={textDirection}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Book title (English or اردو)"
              className={`mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-terracotta focus:outline-none ${
                language === 'ur' ? 'font-urdu text-base' : ''
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Author *</label>
            <input
              type="text"
              required
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author name"
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-terracotta focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Format *</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as BookFormat)}
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            >
              <option value="pdf">PDF</option>
              <option value="epub">EPUB</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Language *</label>
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as BookLanguage)}
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            >
              <option value="en">English (en)</option>
              <option value="ur">Urdu (ur — Auto RTL)</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Text Direction</label>
            <select
              value={textDirection}
              onChange={(e) => setTextDirection(e.target.value as TextDirection)}
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            >
              <option value="ltr">Left-to-Right (LTR)</option>
              <option value="rtl">Right-to-Left (RTL)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Synopsis / Description</label>
            <textarea
              rows={3}
              dir={textDirection}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary for readers..."
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-terracotta focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">
              Categories (comma-separated)
            </label>
            <input
              type="text"
              value={categoriesInput}
              onChange={(e) => setCategoriesInput(e.target.value)}
              placeholder="fiction, urdu-literature, textbooks, kids"
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Tags (comma-separated)</label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="classics, fsc, tts-ready"
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Page / Chapter Count</label>
            <input
              type="number"
              min={1}
              value={pageCount}
              onChange={(e) => setPageCount(e.target.value)}
              placeholder="Auto-filled on PDF/EPUB drop"
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Age Group</label>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            >
              <option value="all">All Ages</option>
              <option value="3-5">Ages 3–5</option>
              <option value="6-8">Ages 6–8</option>
              <option value="9-12">Ages 9–12</option>
              <option value="teen">Teen</option>
              <option value="adult">Adult</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Publish Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'published' | 'draft' | 'archived')}
              className="mt-1.5 w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            >
              <option value="published">Published (Live)</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl border border-border bg-paper px-4 py-2.5">
            <input
              type="checkbox"
              checked={isKidsSafe}
              onChange={(e) => setIsKidsSafe(e.target.checked)}
              className="h-4 w-4 accent-terracotta"
            />
            <span className="text-xs font-semibold text-ink">
              Kids Safe (Include in Kids Corner)
            </span>
          </label>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to="/admin"
            className="rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-subtle"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {isEditing ? 'Save Changes' : 'Publish Book'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminBookFormPage() {
  return (
    <AdminGuard>
      <AdminBookFormContent />
    </AdminGuard>
  );
}
