import { BookFormat, BookLanguage, TextDirection } from '../models/Book';

export interface PublicDomainSearchItem {
  provider: 'gutendex' | 'openlibrary';
  externalId: string;
  title: string;
  author: string;
  description: string;
  language: BookLanguage;
  textDirection: TextDirection;
  format: BookFormat;
  categories: string[];
  tags: string[];
  coverUrl?: string;
  externalFileUrl?: string;
  hasDirectReadableFile: boolean;
}

interface GutendexBook {
  id: number;
  title: string;
  authors: Array<{ name: string }>;
  subjects: string[];
  bookshelves: string[];
  languages: string[];
  formats: Record<string, string>;
}

interface OpenLibraryDoc {
  key: string;
  title: string;
  author_name?: string[];
  language?: string[];
  subject?: string[];
  cover_i?: number;
  ia?: string[];
  ebook_access?: string;
  first_sentence?: string[];
}

function mapLanguage(code?: string): { language: BookLanguage; textDirection: TextDirection } {
  const normalized = (code || '').toLowerCase();
  if (normalized === 'ur' || normalized === 'urd') {
    return { language: 'ur', textDirection: 'rtl' };
  }
  if (normalized === 'en' || normalized === 'eng') {
    return { language: 'en', textDirection: 'ltr' };
  }
  return { language: 'other', textDirection: 'ltr' };
}

function normalizeSubjectsToTags(items: string[] = []): string[] {
  return items
    .slice(0, 6)
    .map((s) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-'),
    )
    .filter(Boolean);
}

export async function searchGutendex(query: string): Promise<PublicDomainSearchItem[]> {
  const url = `https://gutendex.com/books?search=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`Gutendex returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as { results?: GutendexBook[] };
  const results = json.results || [];

  return results.slice(0, 15).map((item) => {
    const epubUrl =
      item.formats['application/epub+zip'] ||
      Object.entries(item.formats).find(([k]) => k.startsWith('application/epub'))?.[1];
    const pdfUrl = item.formats['application/pdf'];
    const coverUrl = item.formats['image/jpeg'];
    const { language, textDirection } = mapLanguage(item.languages?.[0]);
    const author = item.authors?.map((a) => a.name).join(', ') || 'Unknown Author';

    const format: BookFormat = epubUrl ? 'epub' : 'pdf';
    const externalFileUrl = epubUrl || pdfUrl;

    return {
      provider: 'gutendex',
      externalId: String(item.id),
      title: item.title,
      author,
      description:
        item.subjects?.slice(0, 3).join(' • ') ||
        'Public domain work imported from Project Gutenberg via Gutendex.',
      language,
      textDirection,
      format,
      categories: ['fiction', 'classics'],
      tags: ['public-domain', ...normalizeSubjectsToTags(item.subjects)],
      coverUrl,
      externalFileUrl,
      hasDirectReadableFile: Boolean(externalFileUrl),
    };
  });
}

export async function searchOpenLibrary(query: string): Promise<PublicDomainSearchItem[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=15`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`Open Library returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as { docs?: OpenLibraryDoc[] };
  const docs = json.docs || [];

  return docs.map((doc) => {
    const { language, textDirection } = mapLanguage(doc.language?.[0]);
    const author = doc.author_name?.join(', ') || 'Unknown Author';
    const coverUrl = doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
      : undefined;
    const iaId = doc.ebook_access === 'public' ? doc.ia?.[0] : undefined;
    const externalFileUrl = iaId
      ? `https://archive.org/download/${encodeURIComponent(iaId)}/${encodeURIComponent(iaId)}.pdf`
      : undefined;

    return {
      provider: 'openlibrary',
      externalId: doc.key.replace(/^\/works\//, ''),
      title: doc.title,
      author,
      description:
        doc.first_sentence?.[0] ||
        doc.subject?.slice(0, 3).join(' • ') ||
        'Catalog entry from Open Library.',
      language,
      textDirection,
      format: 'pdf',
      categories: ['classics'],
      tags: ['open-library', ...normalizeSubjectsToTags(doc.subject)],
      coverUrl,
      externalFileUrl,
      hasDirectReadableFile: Boolean(externalFileUrl),
    };
  });
}

export async function searchPublicDomainCatalog(
  query: string,
  provider: 'gutendex' | 'openlibrary' | 'all' = 'gutendex',
): Promise<PublicDomainSearchItem[]> {
  if (provider === 'gutendex') return searchGutendex(query);
  if (provider === 'openlibrary') return searchOpenLibrary(query);

  const [gutenberg, openLib] = await Promise.allSettled([
    searchGutendex(query),
    searchOpenLibrary(query),
  ]);

  return [
    ...(gutenberg.status === 'fulfilled' ? gutenberg.value : []),
    ...(openLib.status === 'fulfilled' ? openLib.value : []),
  ];
}
