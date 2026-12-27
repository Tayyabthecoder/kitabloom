import { useEffect, useState } from 'react';
import axios from 'axios';
import { BookOpen, CheckCircle2, Moon, Sun, AlertCircle } from 'lucide-react';
import logoLight from './assets/brand/kitabloom-logo-light.svg';
import logoDark from './assets/brand/kitabloom-logo-dark.svg';
import markIcon from './assets/brand/kitabloom-mark.svg';

interface HealthResponse {
  success: boolean;
  data?: {
    status: string;
    service: string;
    environment: string;
    timestamp: string;
  };
  message?: string;
}

function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    axios
      .get<HealthResponse>(`${apiBase}/health`)
      .then((res) => {
        setHealth(res.data);
        setError(null);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to reach API');
      });
  }, []);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <img
            src={darkMode ? logoDark : logoLight}
            alt="Kitabloom"
            className="h-9 w-auto"
          />
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-subtle px-3 py-2 text-sm font-medium text-ink transition hover:opacity-90"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {darkMode ? 'Warm Light' : 'Library Dark'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="rounded-2xl border border-border bg-surface p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <img src={markIcon} alt="" className="h-10 w-10" />
            <div>
              <span className="inline-block rounded-full bg-subtle px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-terracotta">
                Phase 0 Ready
              </span>
              <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">
                Kitabloom Workspace Initialized
              </h1>
            </div>
          </div>

          <p className="mt-4 max-w-2xl font-serif text-base leading-relaxed text-umber">
            Free multi-language e-library workspace configured with React, Vite, Tailwind CSS
            (Warm &amp; Literary tokens), Express TypeScript API, brand assets, and self-hosted
            Urdu Nastaliq typography.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-paper p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <BookOpen className="h-4 w-4 text-terracotta" />
                API Health Check (<code>/api/v1/health</code>)
              </div>
              {health?.success ? (
                <div className="mt-3 flex items-start gap-2 text-sm text-forest">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-medium">{health.message}</p>
                    <p className="text-xs text-umber">
                      Service: {health.data?.service} • Env: {health.data?.environment}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex items-start gap-2 text-sm text-terracotta">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error || 'Checking API health...'}</span>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-border bg-paper p-5" dir="rtl" lang="ur">
              <p className="text-xs font-semibold text-umber" dir="ltr">
                Urdu RTL &amp; Noto Nastaliq Preview
              </p>
              <p className="mt-2 font-urdu text-xl leading-[2.2] text-ink">
                کتابوں کی دنیا میں خوش آمدید — جہاں کہانیاں اور علم پروان چڑھتے ہیں۔
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
