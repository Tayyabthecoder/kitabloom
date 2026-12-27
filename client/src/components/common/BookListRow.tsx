import { Star, Volume2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Book } from '@/types';
import { BookCover } from './BookCover';

interface BookListRowProps {
  book: Book;
}

export function BookListRow({ book }: BookListRowProps) {
  const isRtl = book.language === 'ur' || book.textDirection === 'rtl';
  const langLabel = book.language === 'ur' ? 'Urdu (RTL)' : book.language === 'en' ? 'English' : 'Other';
  const isTtsReady = book.tags?.includes('tts-ready') || book.format === 'epub';

  return (
    <Link
      to={`/books/${book.slug || book._id}`}
      className="group flex gap-4 rounded-xl border border-border bg-surface p-3.5 transition hover:border-terracotta/50 hover:shadow-sm sm:p-4"
    >
      <div className="w-20 shrink-0 sm:w-24">
        <BookCover book={book} size="sm" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink">
              {book.format}
            </span>
            <span className="rounded bg-subtle px-2 py-0.5 text-[10px] font-medium text-umber">
              {langLabel}
            </span>
            {book.isKidsSafe && (
              <span className="rounded bg-amber/15 px-2 py-0.5 text-[10px] font-semibold text-amber">
                Kids Safe
              </span>
            )}
            {isTtsReady && (
              <span className="inline-flex items-center gap-1 rounded bg-forest/10 px-2 py-0.5 text-[10px] font-medium text-forest">
                <Volume2 className="h-3 w-3" />
                TTS Ready
              </span>
            )}
          </div>

          <div className="mt-2" dir={isRtl ? 'rtl' : 'ltr'} lang={isRtl ? 'ur' : undefined}>
            <h3
              className={`line-clamp-1 font-semibold text-ink transition group-hover:text-terracotta ${
                isRtl ? 'font-urdu text-lg leading-[2.0]' : 'font-display text-lg leading-snug'
              }`}
            >
              {book.title}
            </h3>
            <p className="text-xs font-medium text-umber">{book.author}</p>
            {book.description && (
              <p
                className={`mt-1.5 line-clamp-2 text-xs text-umber ${
                  isRtl ? 'font-urdu text-sm leading-[1.9]' : 'leading-relaxed'
                }`}
              >
                {book.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-umber">
          <span className="inline-flex items-center gap-1 font-semibold text-ink">
            <Star className="h-3.5 w-3.5 fill-amber text-amber" />
            {book.stats?.averageRating > 0 ? book.stats.averageRating.toFixed(1) : 'New'}
            {book.stats?.ratingsCount > 0 && (
              <span className="font-normal text-umber">({book.stats.ratingsCount})</span>
            )}
          </span>
          {book.pageCount && <span>{book.pageCount} pages</span>}
          <span className="capitalize">
            {book.sourceType === 'public_domain' ? 'Public Domain' : 'Curated Library'}
          </span>
        </div>
      </div>
    </Link>
  );
}
