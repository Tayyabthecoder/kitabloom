import { FormEvent, useState } from 'react';
import { CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '@/api/client';

type ReportReason = 'broken_file' | 'wrong_metadata' | 'copyright_issue' | 'inappropriate_content';

interface ReportBookModalProps {
  open: boolean;
  bookId: string;
  bookTitle: string;
  onClose: () => void;
}

const REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: 'broken_file', label: 'Broken or unreadable file' },
  { value: 'wrong_metadata', label: 'Wrong title, author, or book metadata' },
  { value: 'copyright_issue', label: 'Copyright concern' },
  { value: 'inappropriate_content', label: 'Inappropriate content' },
];

export function ReportBookModal({ open, bookId, bookTitle, onClose }: ReportBookModalProps) {
  const [reason, setReason] = useState<ReportReason>('broken_file');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/books/${bookId}/reports`, {
        reason,
        details: details.trim() || undefined,
      });
      setSubmitted(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not submit report'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close report modal"
          className="absolute right-4 top-4 rounded-full p-1.5 text-umber hover:bg-subtle hover:text-ink"
        >
          <X className="h-5 w-5" />
        </button>

        {submitted ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-forest" />
            <h2 className="mt-3 font-display text-xl font-semibold">Report Submitted</h2>
            <p className="mt-2 text-sm text-umber">
              Thank you for helping keep Kitabloom clean. Our moderators will review this book.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setDetails('');
                onClose();
              }}
              className="mt-5 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="flex items-center gap-2 text-terracotta">
              <Flag className="h-4 w-4" />
              <h2 className="font-display text-lg font-semibold text-ink">Report an Issue</h2>
            </div>
            <p className="mt-1 text-xs text-umber">Book: {bookTitle}</p>

            {error && (
              <div className="mt-3 rounded-xl bg-terracotta/10 px-3 py-2 text-xs text-terracotta">
                {error}
              </div>
            )}

            <div className="mt-4 space-y-2">
              {REASONS.map((r) => (
                <label
                  key={r.value}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-paper px-3.5 py-2.5 text-xs font-medium"
                >
                  <input
                    type="radio"
                    name="report-reason"
                    checked={reason === r.value}
                    onChange={() => setReason(r.value)}
                    className="accent-terracotta"
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>

            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Optional details (e.g. broken page number, wrong author)..."
              className="mt-3 w-full rounded-xl border border-border bg-paper p-3 text-sm text-ink focus:border-terracotta focus:outline-none"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-umber"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-2 text-xs font-semibold text-white"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Report
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
