import Link from 'next/link';
import { EyeOff, Star } from 'lucide-react';
import { RecentRatingEntry } from '@/types/profile';

export function RecentRatingsList({ ratings }: { ratings: RecentRatingEntry[] }) {
  if (ratings.length === 0) {
    return <p className="text-sm text-neutral-500">No ratings yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {ratings.map((rating) => {
        const href = `/${rating.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${rating.tmdbId}`;
        return (
          <Link
            key={`${rating.mediaType}-${rating.tmdbId}`}
            href={href}
            className="flex items-center gap-3 rounded-lg border border-neutral-800 bg-neutral-900/40 p-3 hover:bg-neutral-900"
          >
            <div className="h-16 w-11 flex-shrink-0 overflow-hidden rounded bg-neutral-800">
              {rating.posterPath && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={rating.posterPath}
                  alt={rating.title}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="flex flex-1 flex-col gap-0.5">
              <p className="truncate text-sm font-medium text-neutral-100">
                {rating.title}
              </p>
              {rating.review &&
                (rating.containsSpoiler ? (
                  <p className="flex items-center gap-1 text-xs text-amber-400/90">
                    <EyeOff className="h-3 w-3" />
                    Contains spoilers — open the title to read
                  </p>
                ) : (
                  <p className="truncate text-xs text-neutral-500">
                    {rating.review}
                  </p>
                ))}
            </div>
            <span className="flex items-center gap-1 text-sm font-semibold text-yellow-400">
              <Star className="h-4 w-4 fill-current" />
              {rating.overall}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
