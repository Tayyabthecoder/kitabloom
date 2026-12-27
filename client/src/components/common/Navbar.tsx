import { FormEvent, useState } from 'react';
import { BookMarked, LogOut, Moon, Search, ShieldCheck, Sun, User as UserIcon } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import logoDark from '@/assets/brand/kitabloom-logo-dark.svg';
import logoLight from '@/assets/brand/kitabloom-logo-light.svg';
import { useAuth } from '@/context/AuthContext';
import { useKidsMode } from '@/context/KidsModeContext';
import { useTheme } from '@/context/ThemeContext';

export function Navbar() {
  const { isDark, toggleTheme } = useTheme();
  const { user, isAuthenticated, isAdmin, openAuthModal, logout } = useAuth();
  const { isKidsMode } = useKidsMode();
  const [searchTerm, setSearchTerm] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchTerm.trim()) params.set('q', searchTerm.trim());
    if (isKidsMode) params.set('isKidsSafe', 'true');
    navigate(`/browse${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap text-sm font-medium transition ${
      isActive ? 'text-terracotta' : 'text-umber hover:text-ink'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Left: Logo + Search */}
        <div className="flex flex-1 items-center gap-4 lg:gap-6">
          <Link to={isKidsMode ? '/kids' : '/'} className="shrink-0" aria-label="Kitabloom Home">
            <img
              src={isDark ? logoDark : logoLight}
              alt="Kitabloom"
              className="h-8 w-auto sm:h-9"
            />
          </Link>

          <form onSubmit={handleSearch} className="hidden max-w-sm flex-1 md:block">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-umber" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  isKidsMode ? 'Search kids stories...' : 'Search books, authors, subjects...'
                }
                className="w-full rounded-full border border-border bg-paper py-1.5 pl-9 pr-4 text-sm text-ink placeholder:text-umber/70 focus:border-terracotta focus:outline-none"
              />
            </div>
          </form>
        </div>

        {/* Center/Right: Desktop Navigation */}
        <nav className="hidden items-center gap-5 lg:flex">
          {!isKidsMode ? (
            <>
              <NavLink to="/browse" className={navLinkClass}>
                Browse
              </NavLink>
              <Link
                to="/browse?language=ur"
                className="whitespace-nowrap text-sm font-medium text-umber transition hover:text-ink"
              >
                Urdu Adab
              </Link>
              <Link
                to="/browse?category=textbooks"
                className="whitespace-nowrap text-sm font-medium text-umber transition hover:text-ink"
              >
                Study Hub
              </Link>
              <NavLink to="/kids" className={navLinkClass}>
                Kids Corner
              </NavLink>
              <NavLink to="/library" className={navLinkClass}>
                My Library
              </NavLink>
            </>
          ) : (
            <Link
              to="/kids"
              className="inline-flex items-center gap-1.5 rounded-full bg-amber/15 px-3 py-1 text-xs font-semibold text-amber"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Kids Safe Mode Active
            </Link>
          )}
        </nav>

        {/* Far Right: Theme + Auth */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Warm Light mode' : 'Switch to Library Dark mode'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-paper text-ink transition hover:bg-subtle"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {isAuthenticated && user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-paper px-3 text-sm font-medium text-ink transition hover:bg-subtle"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-terracotta text-xs font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">{user.name}</span>
              </button>

              {menuOpen && (
                <div
                  onMouseLeave={() => setMenuOpen(false)}
                  className="absolute right-0 mt-2 w-52 rounded-xl border border-border bg-surface p-1.5 shadow-lg"
                >
                  <div className="border-b border-border px-3 py-2">
                    <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                    <p className="truncate text-xs text-umber">{user.email}</p>
                  </div>
                  <Link
                    to="/library"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-subtle"
                  >
                    <BookMarked className="h-4 w-4 text-umber" />
                    My Library
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-terracotta hover:bg-subtle"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Admin Panel
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-umber hover:bg-subtle hover:text-ink"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="hidden rounded-full px-3 py-2 text-sm font-medium text-ink transition hover:bg-subtle sm:inline-flex"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
              >
                <UserIcon className="h-3.5 w-3.5 sm:hidden" />
                <span>Join Free</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
