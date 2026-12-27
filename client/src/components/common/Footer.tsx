import { Link } from 'react-router-dom';
import markIcon from '@/assets/brand/kitabloom-mark.svg';

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface pb-20 pt-10 md:pb-10">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-3">
          <img src={markIcon} alt="" className="h-8 w-8" />
          <div>
            <p className="font-display text-base font-semibold text-ink">Kitabloom</p>
            <p className="text-xs text-umber">
              Free multi-language e-library — where stories &amp; knowledge bloom.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-umber">
          <Link to="/browse" className="hover:text-ink">
            Browse Catalog
          </Link>
          <Link to="/browse?language=ur" className="hover:text-ink">
            Urdu Adab
          </Link>
          <Link to="/browse?category=textbooks" className="hover:text-ink">
            Study Hub
          </Link>
          <Link to="/kids" className="hover:text-ink">
            Kids Corner
          </Link>
        </div>
      </div>
    </footer>
  );
}
