import { useState } from 'react';
import type { Book } from '@/types';

interface BookCoverProps {
  book: Pick<Book, 'title' | 'author' | 'language' | 'textDirection' | 'categories' | 'isKidsSafe' | 'storage'>;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const COVER_PALETTES = [
  { bg: 'from-[#2F5D50] to-[#1D3B33]', text: 'text-[#FAF7F2]', accent: 'bg-[#E08E26]' },
  { bg: 'from-[#8C3B2B] to-[#5E2419]', text: 'text-[#FAF7F2]', accent: 'bg-[#F4ECD8]' },
  { bg: 'from-[#3B4D63] to-[#233040]', text: 'text-[#FAF7F2]', accent: 'bg-[#D17A63]' },
  { bg: 'from-[#5A4634] to-[#3A2B1F]', text: 'text-[#FAF7F2]', accent: 'bg-[#529985]' },
  { bg: 'from-[#2B6E7D] to-[#1A4854]', text: 'text-[#FAF7F2]', accent: 'bg-[#E08E26]' },
];

function getPaletteIndex(title: string): number {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) % COVER_PALETTES.length;
  }
  return Math.abs(hash);
}

export function BookCover({ book, className = '', size = 'md' }: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const coverUrl = book.storage?.coverUrl;
  const isRtl = book.language === 'ur' || book.textDirection === 'rtl';

  if (coverUrl && !imgFailed) {
    return (
      <img
        src={coverUrl}
        alt={book.title}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`aspect-[2/3] w-full rounded-xl object-cover shadow-sm ${className}`}
      />
    );
  }

  const palette = COVER_PALETTES[getPaletteIndex(book.title)];
  const titleSizeClass =
    size === 'lg'
      ? isRtl
        ? 'text-xl leading-[2.1]'
        : 'text-xl leading-snug'
      : size === 'sm'
        ? isRtl
          ? 'text-xs leading-[1.9]'
          : 'text-xs leading-tight'
        : isRtl
          ? 'text-base leading-[2.0]'
          : 'text-base leading-snug';

  return (
    <div
      className={`relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br ${palette.bg} ${palette.text} p-4 shadow-sm ${className}`}
      dir={isRtl ? 'rtl' : 'ltr'}
      lang={isRtl ? 'ur' : undefined}
    >
      {/* Subtle literary spine groove */}
      <div className="pointer-events-none absolute inset-y-0 left-2 w-px bg-white/15" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.14),transparent_60%)]" />

      <div className="relative flex items-center justify-between gap-2 pt-4">
        <span className={`h-1 w-8 rounded-full opacity-80 ${palette.accent}`} />
      </div>

      <div className="relative my-auto py-2">
        <p
          className={`line-clamp-3 font-semibold ${isRtl ? 'font-urdu' : 'font-display'} ${titleSizeClass}`}
        >
          {book.title}
        </p>
      </div>

      <div className="relative border-t border-white/20 pt-2">
        <p className={`truncate opacity-85 ${size === 'sm' ? 'text-[10px]' : 'text-xs'}`}>
          {book.author}
        </p>
      </div>
    </div>
  );
}
