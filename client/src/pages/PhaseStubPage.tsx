import { ArrowLeft, Construction } from 'lucide-react';
import { Link } from 'react-router-dom';

interface PhaseStubPageProps {
  title: string;
  phase: string;
  description: string;
}

export function PhaseStubPage({ title, phase, description }: PhaseStubPageProps) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <div className="rounded-3xl border border-border bg-surface p-8 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-terracotta">
          <Construction className="h-6 w-6" />
        </div>
        <span className="mt-4 inline-block rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-terracotta">
          {phase}
        </span>
        <h1 className="mt-3 font-display text-2xl font-semibold text-ink">{title}</h1>
        <p className="mt-2 text-sm text-umber">{description}</p>
        <Link
          to="/browse"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Browse Catalog
        </Link>
      </div>
    </div>
  );
}
