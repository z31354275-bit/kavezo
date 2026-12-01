import { MessageSquarePlus, Star, X } from 'lucide-react';
import { useState } from 'react';
import type { Review } from '../types/kavezo';
import { computeReviewStats } from '../utils/cafeLogic';

interface ReviewsSectionProps {
  reviews: Review[];
  drinkNames: string[];
  onAddReview: (review: {
    author: string;
    triedItem: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
}

const INITIAL_VISIBLE_COUNT = 4;

export function ReviewsSection({ reviews, drinkNames, onAddReview }: ReviewsSectionProps) {
  const [filterMode, setFilterMode] = useState<'all' | '5star'>('all');
  const [showAll, setShowAll] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [author, setAuthor] = useState('');
  const [triedItem, setTriedItem] = useState(drinkNames[0] ?? 'Hazelnut Latte');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const published = reviews.filter((r) => r.moderationStatus !== 'Archived');
  const stats = computeReviewStats(published);
  const filtered =
    filterMode === '5star' ? published.filter((r) => r.rating === 5) : published;
  const displayed = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE_COUNT);
  const hasDemoSamples = published.some((r) => r.isDemoSample);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!author.trim()) {
      setFormError('Please enter your name.');
      return;
    }
    if (!comment.trim()) {
      setFormError('Please share a short note about your visit.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onAddReview({
        author: author.trim(),
        triedItem,
        rating,
        comment: comment.trim(),
      });
      setAuthor('');
      setComment('');
      setRating(5);
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to post review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12 lg:py-16">
      <div className="rounded-[1.75rem] sm:rounded-[2rem] border border-[#E5DACB] bg-[#EFE8DF] p-4 sm:p-10 lg:p-12">
        <div className="flex flex-col gap-5 sm:gap-6 border-b border-[#DDD0C0] pb-6 sm:pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#B83B14]">
              Guest Stories · Pabna
            </p>
            <h2 className="mt-1 font-display text-[1.85rem] font-extrabold tracking-[-0.025em] text-[#361C11] leading-tight sm:text-4xl [text-wrap:balance]">
              Moments Worth Coming Back For
            </h2>

            <div className="mt-3 flex flex-wrap items-center gap-2.5 text-sm text-[#5A463B] tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#361C11]">
                <Star className="h-4 w-4 fill-[#F2A922] text-[#F2A922]" />
                {stats.averageRating} / 5.0
              </span>
              <span aria-hidden="true">·</span>
              <span>{stats.totalReviews} reviews</span>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#6B584C] tabular-nums">
              Food {stats.foodAvg} · Service {stats.serviceAvg} · Atmosphere {stats.atmosphereAvg}
            </p>
            {hasDemoSamples && (
              <p className="mt-1.5 text-[11px] text-[#8A7668]">
                Includes sample guest highlights alongside live visitor reviews.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="inline-flex rounded-full bg-white p-1 border border-[#DFD3C3]">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`h-9 rounded-full px-3.5 sm:px-4 text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'all' ? 'bg-[#3D1F12] text-white' : 'text-[#5A463B] hover:text-[#361C11]'
                }`}
              >
                All ({published.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('5star')}
                className={`h-9 rounded-full px-3.5 sm:px-4 text-xs font-bold transition-colors cursor-pointer ${
                  filterMode === '5star'
                    ? 'bg-[#3D1F12] text-white'
                    : 'text-[#5A463B] hover:text-[#361C11]'
                }`}
              >
                5 Stars
              </button>
            </div>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B83B14] px-4 sm:px-5 text-xs font-bold text-white hover:bg-[#9E310F] transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>Write a Review</span>
            </button>
          </div>
        </div>

        {/* Review Cards Grid */}
        <div className="mt-6 sm:mt-8 grid grid-cols-1 gap-3.5 sm:gap-5 md:grid-cols-2">
          {displayed.map((review) => (
            <article
              key={review.id}
              className="flex flex-col justify-between rounded-[1.25rem] sm:rounded-[1.5rem] border border-[#E6DACB] bg-white p-4 sm:p-6 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#361C11]">
                      {review.author}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#8A7668]">
                      {review.isDemoSample ? 'Sample Highlight' : review.badge} · Tried {review.triedItem}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-4 w-4 ${
                          idx < review.rating
                            ? 'fill-[#F2A922] text-[#F2A922]'
                            : 'text-[#E0D6C8]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <p className="mt-3 sm:mt-4 text-sm leading-relaxed text-[#361C11]">
                  “{review.comment}”
                </p>

                {review.staffReply && (
                  <div className="mt-3 rounded-xl border border-[#EFE7DC] bg-[#FAF6F0] px-3.5 py-2.5 text-xs text-[#5A463B]">
                    <span className="font-bold text-[#B83B14]">KÁVÉZÓ Barista Reply:</span>{' '}
                    {review.staffReply}
                  </div>
                )}
              </div>

              <div className="mt-4 sm:mt-5 flex items-center justify-between border-t border-[#EFE7DC] pt-3 text-xs text-[#8A7668] tabular-nums">
                <span>
                  Food {review.foodScore} · Service {review.serviceScore} · Atmosphere{' '}
                  {review.atmosphereScore}
                </span>
                <span>{review.createdAt}</span>
              </div>
            </article>
          ))}
        </div>

        {filtered.length > INITIAL_VISIBLE_COUNT && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex h-11 items-center rounded-full border border-[#361C11] bg-white px-6 text-xs font-bold text-[#361C11] hover:bg-[#361C11] hover:text-white transition-colors cursor-pointer tabular-nums"
            >
              {showAll ? 'Show Fewer Reviews' : `View All Reviews (${filtered.length})`}
            </button>
          </div>
        )}
      </div>

      {/* Write a Review Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Write a Review"
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#FAF6F0] p-5 sm:p-6 shadow-2xl border border-[#E5DACB]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#B83B14]">
                  Share Your Visit
                </p>
                <h3 className="font-display text-2xl font-extrabold text-[#361C11]">
                  Write a Review
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close review modal"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#361C11] border border-[#E5DACB] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {formError && (
                <p className="rounded-xl bg-[#FDECEA] px-3.5 py-2.5 text-xs font-semibold text-[#B83B14]">
                  {formError}
                </p>
              )}

              <div>
                <label className="block text-xs font-bold text-[#361C11] mb-1.5">Your Name</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="e.g. Tasnim Tabassum"
                  className="h-11 w-full rounded-xl border border-[#DFD3C3] bg-white px-3.5 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#361C11] mb-1.5">Drink Tried</label>
                <select
                  value={triedItem}
                  onChange={(e) => setTriedItem(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#DFD3C3] bg-white px-3.5 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                >
                  {drinkNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#361C11] mb-1.5">Rating</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          star <= rating ? 'fill-[#F2A922] text-[#F2A922]' : 'text-[#D6C9B8]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#361C11] mb-1.5">Your Review</label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How was the coffee, vibe, and service?"
                  className="w-full rounded-xl border border-[#DFD3C3] bg-white p-3.5 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-full bg-[#B83B14] text-sm font-bold text-white hover:bg-[#9E310F] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Posting Review...' : 'Post Guest Review'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
