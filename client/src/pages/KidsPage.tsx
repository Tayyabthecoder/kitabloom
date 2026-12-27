import { FormEvent, useEffect, useState } from 'react';
import { Lock, ShieldCheck, Smile, Unlock, Volume2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { BookCard } from '@/components/common/BookCard';
import { useKidsMode } from '@/context/KidsModeContext';
import type { AgeGroup, ApiEnvelope, Book, BookLanguage } from '@/types';

const AGE_PILLS: Array<{ label: string; value: AgeGroup | '' }> = [
  { label: 'All Ages', value: '' },
  { label: 'Ages 3–5', value: '3-5' },
  { label: 'Ages 6–8', value: '6-8' },
  { label: 'Ages 9–12', value: '9-12' },
];

export function KidsPage() {
  const { isKidsMode, hasPin, enableKidsMode, disableKidsMode } = useKidsMode();
  const [books, setBooks] = useState<Book[]>([]);
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>('');
  const [language, setLanguage] = useState<BookLanguage | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pinModalOpen, setPinModalOpen] = useState<'enable' | 'disable' | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const params: Record<string, string | number | boolean> = {
      isKidsSafe: true,
      sort: 'top_rated',
      limit: 24,
    };
    if (ageGroup) params.ageGroup = ageGroup;
    if (language) params.language = language;

    apiClient
      .get<ApiEnvelope<Book[]>>('/books', { params })
      .then((res) => {
        if (active) {
          setBooks(res.data.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load Kids Corner books'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ageGroup, language]);

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPinError(null);

    if (pinModalOpen === 'enable') {
      if (pinInput.trim() && !/^\d{4}$/.test(pinInput.trim())) {
        setPinError('Please enter a 4-digit PIN (or leave blank for no PIN).');
        return;
      }
      enableKidsMode(pinInput.trim() || undefined);
      setPinInput('');
      setPinModalOpen(null);
    } else if (pinModalOpen === 'disable') {
      const result = disableKidsMode(pinInput.trim());
      if (!result.ok) {
        setPinError(result.error || 'Incorrect PIN');
        return;
      }
      setPinInput('');
      setPinModalOpen(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6">
      {/* Kids Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-[#E08E26]/30 bg-gradient-to-br from-[#FFF8EB] via-surface to-[#EAF6F8] p-6 shadow-sm dark:from-[#2A2218] dark:via-surface dark:to-[#18262A] sm:p-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E08E26]/15 px-3.5 py-1 text-xs font-bold text-[#E08E26]">
              <Smile className="h-4 w-4" />
              Kids Corner • Safe Reading Space
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold text-ink sm:text-4xl">
              Stories, adventures &amp; read-aloud fun for young minds
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-umber">
              Every book here is verified Kids Safe. Look for the{' '}
              <span className="inline-flex items-center gap-1 font-semibold text-[#2B8A9E]">
                <Volume2 className="h-3.5 w-3.5" /> Read-Aloud
              </span>{' '}
              icon to listen along!
            </p>
          </div>

          {/* Kids Safe Lock Control */}
          <div className="shrink-0">
            {isKidsMode ? (
              <button
                type="button"
                onClick={() => {
                  if (hasPin) {
                    setPinError(null);
                    setPinModalOpen('disable');
                  } else {
                    disableKidsMode();
                  }
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#2B8A9E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                <Unlock className="h-4 w-4" />
                Exit Kids Safe Mode {hasPin ? '(PIN)' : ''}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPinError(null);
                  setPinModalOpen('enable');
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#E08E26] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                <Lock className="h-4 w-4" />
                Lock Kids Safe Mode
              </button>
            )}
          </div>
        </div>

        {/* Age Group & Language Pills */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {AGE_PILLS.map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => setAgeGroup(pill.value)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                  ageGroup === pill.value
                    ? 'bg-[#E08E26] text-white shadow-sm'
                    : 'border border-border bg-surface text-ink hover:border-[#E08E26]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {[
              { label: 'All Languages', value: '' as const },
              { label: 'English', value: 'en' as const },
              { label: 'اردو (Urdu)', value: 'ur' as const },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setLanguage(opt.value)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  language === opt.value
                    ? 'bg-[#2B8A9E] text-white'
                    : 'border border-border bg-surface text-umber hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div className="mt-6 rounded-2xl border border-terracotta/30 bg-terracotta/10 p-4 text-sm text-terracotta">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-subtle" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-border bg-surface p-12 text-center">
          <p className="font-display text-xl font-semibold text-ink">
            No kids stories match this filter yet
          </p>
          <button
            type="button"
            onClick={() => {
              setAgeGroup('');
              setLanguage('');
            }}
            className="mt-4 rounded-xl bg-[#E08E26] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Show All Kids Books
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4">
          {books.map((book) => (
            <BookCard key={book._id} book={book} kidsAccent />
          ))}
        </div>
      )}

      {/* Parent PIN Modal */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <form
            onSubmit={handlePinSubmit}
            className="w-full max-w-sm rounded-3xl border border-border bg-surface p-6 text-ink shadow-xl"
          >
            <div className="flex items-center gap-2 text-[#2B8A9E]">
              <ShieldCheck className="h-5 w-5" />
              <h2 className="font-display text-xl font-semibold text-ink">
                {pinModalOpen === 'enable' ? 'Enable Kids Safe Mode' : 'Enter Parent PIN'}
              </h2>
            </div>
            <p className="mt-2 text-xs text-umber">
              {pinModalOpen === 'enable'
                ? 'Hides adult catalog links and locks search to Kids Safe books. Optionally set a 4-digit PIN to exit.'
                : 'Enter the 4-digit PIN to return to the full Kitabloom library.'}
            </p>

            {pinError && <p className="mt-3 text-xs font-semibold text-terracotta">{pinError}</p>}

            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={pinModalOpen === 'enable' ? 'Optional 4-digit PIN' : '4-digit PIN'}
              className="mt-4 w-full rounded-xl border border-border bg-paper px-4 py-2.5 text-center text-lg font-bold tracking-[0.4em] text-ink focus:border-[#2B8A9E] focus:outline-none"
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinModalOpen(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-umber"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#2B8A9E] px-5 py-2 text-xs font-semibold text-white"
              >
                {pinModalOpen === 'enable' ? 'Lock Kids Mode' : 'Unlock'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
