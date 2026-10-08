import { User } from 'lucide-react';
import { PublicRating } from '@/types/ratings';

export function ReviewsList({ reviews }: { reviews: PublicRating[] }) {
  if (reviews.length === 0) {
    return (
      <p className="text-sm text-neutral-500">
        No reviews yet. Be the first to rate this title.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {reviews.map((review, index) => (
        <div
          key={`${review.username}-${index}`}
          className="flex gap-3 rounded-lg border border-neutral-800 bg-neutral-900/40 p-4"
        >
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
            {review.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={review.avatarUrl}
                alt={review.username}
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-4 w-4 text-neutral-500" />
            )}
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-white">
                {review.username}
              </span>
              <span className="flex items-center gap-1 text-sm font-semibold text-red-400">
                {review.overall}
                <span className="text-xs text-neutral-500">/10</span>
              </span>
            </div>
            {review.review && (
              <p className="text-sm text-neutral-300">{review.review}</p>
            )}
            <div className="flex flex-wrap gap-3 text-xs text-neutral-500">
              <span>Plot {review.plot}</span>
              <span>Acting {review.acting}</span>
              <span>Visuals {review.visuals}</span>
              <span>Music {review.music}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
