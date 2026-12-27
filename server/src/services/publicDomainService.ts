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

function isEnglishLanguageList(codes?: string[]): boolean {
  if (!codes || codes.length === 0) return false;
  return codes.some((code) => {
    const normalized = code.toLowerCase();
    return normalized === 'en' || normalized === 'eng';
  });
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
  const url = `https://gutendex.com/books?languages=en&search=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`Gutendex returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as { results?: GutendexBook[] };
  const results = (json.results || []).filter((item) => isEnglishLanguageList(item.languages));

  return results.slice(0, 15).map((item) => {
    const epubUrl =
      item.formats['application/epub+zip'] ||
      Object.entries(item.formats).find(([k]) => k.startsWith('application/epub'))?.[1];
    const pdfUrl = item.formats['application/pdf'];
    const coverUrl = item.formats['image/jpeg'];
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
        'Public domain English work imported from Project Gutenberg via Gutendex.',
      language: 'en',
      textDirection: 'ltr',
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
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&language=eng&limit=15`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`Open Library returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as { docs?: OpenLibraryDoc[] };
  const docs = (json.docs || []).filter(
    (doc) => !doc.language || isEnglishLanguageList(doc.language),
  );

  return docs.map((doc) => {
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
        'English catalog entry from Open Library.',
      language: 'en',
      textDirection: 'ltr',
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
