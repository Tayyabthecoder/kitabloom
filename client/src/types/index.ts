export type ReaderTheme = 'light' | 'sepia' | 'dark';
export type ReaderFontFamily = 'serif' | 'sans' | 'nastaliq';

export interface UserPreferences {
  readerTheme: ReaderTheme;
  fontSize: number;
  fontFamily: ReaderFontFamily;
  lineHeight: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  authProvider: 'local' | 'google';
  role: 'user' | 'admin';
  preferences: UserPreferences;
  createdAt?: string;
}

export type BookLanguage = 'en' | 'ur' | 'other';
export type TextDirection = 'ltr' | 'rtl';
export type BookFormat = 'pdf' | 'epub';
export type AgeGroup = 'all' | '3-5' | '6-8' | '9-12' | 'teen' | 'adult';
export type BookSourceType = 'r2_upload' | 'public_domain';

export interface Book {
  _id: string;
  title: string;
  slug: string;
  author: string;
  description: string;
  language: BookLanguage;
  textDirection: TextDirection;
  format: BookFormat;
  categories: string[];
  tags: string[];
  isKidsSafe: boolean;
  ageGroup: AgeGroup;
  sourceType: BookSourceType;
  externalSource?: {
    provider: 'gutendex' | 'openlibrary' | null;
    externalId?: string;
    externalFileUrl?: string;
  };
  storage?: {
    fileKey?: string;
    coverKey?: string;
    coverUrl?: string;
    fileSizeBytes?: number;
  };
  pageCount?: number;
  status: 'draft' | 'published' | 'archived';
  stats: {
    readsCount: number;
    averageRating: number;
    ratingsCount: number;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface BookShelves {
  trending: Book[];
  urduClassics: Book[];
  studyHub: Book[];
  kidsCorner: Book[];
  recentlyAdded: Book[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: PaginationMeta;
}

export interface BooksFilterParams {
  q?: string;
  language?: BookLanguage;
  category?: string;
  format?: BookFormat;
  sourceType?: BookSourceType;
  isKidsSafe?: boolean;
  ageGroup?: AgeGroup;
  minRating?: number;
  sort?: 'popular' | 'newest' | 'top_rated';
  page?: number;
  limit?: number;
}
