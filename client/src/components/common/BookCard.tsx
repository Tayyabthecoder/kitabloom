import { Star, Volume2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Book } from '@/types';
import { BookCover } from './BookCover';

interface BookCardProps {
  book: Book;
  kidsAccent?: boolean;
}

export function BookCard({ book, kidsAccent = false }: BookCardProps) {
  const isRtl = book.language === 'ur' || book.textDirection === 'rtl';
  const langLabel = book.language === 'ur' ? 'UR' : book.language === 'en' ? 'EN' : 'OTHER';
  const isTtsReady = book.tags?.includes('tts-ready') || book.format === 'epub';

  return (
    <Link
      to={`/books/${book.slug || book._id}`}
      className={`group flex flex-col overflow-hidden border border-border bg-surface p-3 transition hover:-translate-y-0.5 hover:shadow-md ${
        kidsAccent ? 'rounded-2xl' : 'rounded-xl'
      }`}
    >
      <div className="relative">
        <BookCover book={book} />

        {/* Top-left Language / Kids Pill */}
        <div className="absolute left-2 top-2 flex items-center gap-1">
          <span className="rounded-md bg-ink/80 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-paper backdrop-blur-sm">
            {book.isKidsSafe && kidsAccent ? 'KIDS' : langLabel}
          </span>
          {book.isKidsSafe && !kidsAccent && (
            <span className="rounded-md bg-amber px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
              KIDS
            </span>
          )}
        </div>

        {/* Top-right Format Badge */}
        <span className="absolute right-2 top-2 rounded-md bg-surface/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink shadow-sm backdrop-blur-sm">
          {book.format}
        </span>
      </div>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
        <div dir={isRtl ? 'rtl' : 'ltr'} lang={isRtl ? 'ur' : undefined}>
          <h3
            className={`line-clamp-2 font-semibold text-ink transition group-hover:text-terracotta ${
              isRtl ? 'font-urdu text-base leading-[2.0]' : 'font-display text-[15px] leading-snug'
            }`}
          >
            {book.title}
          </h3>
          <p className="mt-1 truncate text-xs text-umber">{book.author}</p>
        </div>

        <div className="flex items-center justify-between border-t border-border/70 pt-2 text-[11px] text-umber">
          <span className="inline-flex items-center gap-1 font-medium text-ink">
            <Star className="h-3.5 w-3.5 fill-amber text-amber" />
            {book.stats?.averageRating > 0 ? book.stats.averageRating.toFixed(1) : 'New'}
          </span>

          <span className="inline-flex items-center gap-1 truncate">
            {isTtsReady && (
              <Volume2
                className="h-3 w-3 shrink-0 text-forest"
                aria-label="Read-Aloud Ready"
              />
            )}
            {book.pageCount
              ? `${book.pageCount}p`
              : book.sourceType === 'public_domain'
                ? 'Public Domain'
                : 'Library'}
          </span>
        </div>
      </div>
    </Link>
  );
}
