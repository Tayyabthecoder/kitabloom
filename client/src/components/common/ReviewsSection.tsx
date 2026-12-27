import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Loader2, Star, Trash2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import type { ApiEnvelope } from '@/types';

interface ReviewItem {
  _id: string;
  rating: number;
  comment?: string;
  createdAt: string;
  updatedAt: string;
  userId?: {
    _id: string;
    name: string;
  };
}

interface ReviewsSectionProps {
  bookId: string;
  onStatsUpdated: (stats: { averageRating: number; ratingsCount: number }) => void;
}

export function ReviewsSection({ bookId, onStatsUpdated }: ReviewsSectionProps) {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<ReviewItem[]>>(`/books/${bookId}/reviews`);
      const items = res.data.data;
      setReviews(items);

      if (user) {
        const mine = items.find((r) => r.userId?._id === user.id);
        if (mine) {
          setRating(mine.rating);
          setComment(mine.comment || '');
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load reviews'));
    } finally {
      setLoading(false);
    }
  }, [bookId, user]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const myReview = user ? reviews.find((r) => r.userId?._id === user.id) : undefined;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.put<
        ApiEnvelope<{ review: ReviewItem; stats: { averageRating: number; ratingsCount: number } }>
      >(`/books/${bookId}/reviews`, {
        rating,
        comment: comment.trim() || undefined,
      });
      onStatsUpdated(res.data.data.stats);
      await loadReviews();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to submit review'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOwn = async () => {
    setSubmitting(true);
    try {
      const res = await apiClient.delete<
        ApiEnvelope<{ stats: { averageRating: number; ratingsCount: number } }>
      >(`/books/${bookId}/reviews`);
      onStatsUpdated(res.data.data.stats);
      setRating(5);
      setComment('');
      await loadReviews();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete review'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-10 rounded-2xl border border-border bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-ink">
          Ratings &amp; Reviews ({reviews.length})
        </h2>
        {!isAuthenticated && (
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="text-xs font-semibold text-terracotta hover:underline"
          >
            Sign in to rate &amp; review
          </button>
        )}
      </div>

      {isAuthenticated && (
        <form onSubmit={handleSubmit} className="mt-5 rounded-xl border border-border bg-paper p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-ink">
              {myReview ? 'Update your review' : 'Leave a rating'}
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="p-0.5 transition hover:scale-110"
                >
                  <Star
                    className={`h-5 w-5 ${
                      star <= rating ? 'fill-amber text-amber' : 'text-border'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your thoughts on this book (optional)..."
            className="mt-3 w-full rounded-xl border border-border bg-surface p-2.5 text-sm text-ink focus:border-terracotta focus:outline-none"
          />

          <div className="mt-3 flex items-center justify-between gap-2">
            {myReview ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteOwn()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-umber hover:text-terracotta"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete my review
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {myReview ? 'Update Review' : 'Submit Review'}
            </button>
          </div>
        </form>
      )}

      {error && <p className="mt-3 text-xs text-terracotta">{error}</p>}

      {loading ? (
        <p className="mt-5 text-xs text-umber">Loading reviews...</p>
      ) : reviews.length === 0 ? (
        <p className="mt-5 text-sm text-umber">
          No reviews yet. Be the first reader to share a review!
        </p>
      ) : (
        <div className="mt-5 space-y-3">
          {reviews.map((rev) => (
            <div key={rev._id} className="rounded-xl border border-border/80 bg-paper p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">{rev.userId?.name || 'Reader'}</p>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < rev.rating ? 'fill-amber text-amber' : 'text-border'
                      }`}
                    />
                  ))}
                </div>
              </div>
              {rev.comment && <p className="mt-2 text-sm text-ink/90">{rev.comment}</p>}
              <p className="mt-1.5 text-[11px] text-umber">
                {new Date(rev.updatedAt).toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
