import { FormEvent, useState } from 'react';
import { Bookmark, Highlighter, Plus, StickyNote, Trash2, X } from 'lucide-react';
import type { BookAnnotation } from '@/types';

interface NotesDrawerProps {
  open: boolean;
  onClose: () => void;
  annotations: BookAnnotation[];
  currentLocationLabel: string;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onAddNote: (noteText: string) => Promise<void>;
  onJumpToAnnotation: (annotation: BookAnnotation) => void;
  onDeleteAnnotation: (id: string) => Promise<void>;
}

const COLOR_SWATCH: Record<string, string> = {
  yellow: 'bg-yellow-300',
  green: 'bg-emerald-300',
  blue: 'bg-sky-300',
  pink: 'bg-rose-300',
};

export function NotesDrawer({
  open,
  onClose,
  annotations,
  currentLocationLabel,
  isAuthenticated,
  onRequireAuth,
  onAddNote,
  onJumpToAnnotation,
  onDeleteAnnotation,
}: NotesDrawerProps) {
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    try {
      await onAddNote(noteDraft.trim());
      setNoteDraft('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-80 max-w-full flex-col border-l border-border bg-surface text-ink shadow-2xl sm:w-96">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-display text-lg font-semibold">Bookmarks &amp; Notes</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-umber hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Add Note Form */}
        <form onSubmit={handleSubmit} className="border-b border-border p-4">
          <p className="text-xs font-semibold text-umber">
            Add note at <span className="text-ink">{currentLocationLabel}</span>
          </p>
          <textarea
            rows={2}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder={
              isAuthenticated
                ? 'Write a study note or reflection...'
                : 'Sign in to save personal notes...'
            }
            className="mt-2 w-full rounded-xl border border-border bg-paper p-2.5 text-sm text-ink focus:border-terracotta focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-terracotta py-2 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {isAuthenticated ? (saving ? 'Saving...' : 'Save Note') : 'Sign In to Save Notes'}
          </button>
        </form>

        {/* List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {annotations.length === 0 ? (
            <p className="py-8 text-center text-xs text-umber">
              No bookmarks, highlights, or notes for this book yet.
            </p>
          ) : (
            annotations.map((ann) => (
              <div
                key={ann._id}
                className="group rounded-xl border border-border bg-paper p-3 transition hover:border-terracotta/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToAnnotation(ann)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-terracotta hover:underline"
                  >
                    {ann.type === 'bookmark' && <Bookmark className="h-3.5 w-3.5" />}
                    {ann.type === 'highlight' && <Highlighter className="h-3.5 w-3.5" />}
                    {ann.type === 'note' && <StickyNote className="h-3.5 w-3.5" />}
                    <span className="capitalize">{ann.type}</span>
                    {ann.location.pdfPage ? ` • Page ${ann.location.pdfPage}` : ''}
                  </button>

                  <div className="flex items-center gap-1.5">
                    {ann.type === 'highlight' && (
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${COLOR_SWATCH[ann.color] || 'bg-yellow-300'}`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteAnnotation(ann._id)}
                      aria-label="Delete annotation"
                      className="rounded p-1 text-umber opacity-70 hover:text-terracotta hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {ann.selectedText && (
                  <p className="mt-2 border-l-2 border-amber pl-2.5 text-xs italic text-ink/90">
                    “{ann.selectedText}”
                  </p>
                )}

                {ann.noteText && <p className="mt-1.5 text-xs text-ink">{ann.noteText}</p>}
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
