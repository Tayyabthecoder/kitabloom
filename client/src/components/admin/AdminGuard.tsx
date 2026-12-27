import { ReactNode } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export function AdminGuard({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, isAdmin, openAuthModal } = useAuth();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-terracotta border-t-transparent" />
        <p className="mt-3 text-sm text-umber">Verifying admin session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-border bg-surface p-8 shadow-sm">
          <ShieldCheck className="mx-auto h-10 w-10 text-terracotta" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-ink">
            Admin Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-umber">
            Sign in with an administrator account to upload books, import public-domain titles, and
            moderate reports.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="mt-6 rounded-xl bg-terracotta px-6 py-2.5 text-sm font-semibold text-white"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-border bg-surface p-8 shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-terracotta" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-ink">
            Admin Privileges Required
          </h1>
          <p className="mt-2 text-sm text-umber">
            Your current account does not have administrator permissions.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-xl border border-border px-5 py-2.5 text-sm font-semibold text-ink hover:bg-subtle"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
