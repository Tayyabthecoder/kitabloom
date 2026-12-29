import { BookMarked, Compass, Download, Home, Smile, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useKidsMode } from '@/context/KidsModeContext';

export function MobileBottomNav() {
  const { isAuthenticated, openAuthModal } = useAuth();
  const { isKidsMode } = useKidsMode();

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
      isActive ? 'text-terracotta' : 'text-umber'
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 px-2 py-1">
        <NavLink to={isKidsMode ? '/kids' : '/'} className={itemClass}>
          <Home className="h-5 w-5" />
          <span>Home</span>
        </NavLink>

        <NavLink to={isKidsMode ? '/browse?isKidsSafe=true' : '/browse'} className={itemClass}>
          <Compass className="h-5 w-5" />
          <span>Search</span>
        </NavLink>

        <NavLink to="/kids" className={itemClass}>
          <Smile className="h-5 w-5" />
          <span>Kids</span>
        </NavLink>

        <NavLink to="/library" className={itemClass}>
          <BookMarked className="h-5 w-5" />
          <span>Library</span>
        </NavLink>

        {isAuthenticated ? (
          <NavLink to="/library?tab=offline" className={itemClass}>
            <Download className="h-5 w-5" />
            <span>Offline</span>
          </NavLink>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-umber"
          >
            <User className="h-5 w-5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </nav>
  );
}
