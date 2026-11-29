import Link from 'next/link';
import { RecommendationItem } from '@/types/recommendations';
import { cn } from '@/lib/utils';
import { TiltPoster } from '@/components/fx/tilt-poster';
import { RatingBadge } from '@/components/movie-card';

function getYear(releaseDate: string | null): string {
  if (!releaseDate) return '—';
  const year = new Date(releaseDate).getFullYear();
  return Number.isNaN(year) ? '—' : String(year);
}

export function RecommendationCard({
  item,
  className,
  showReasons = true,
}: {
  item: RecommendationItem;
  className?: string;
  showReasons?: boolean;
}) {
  const href = `/${item.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${item.tmdbId}`;

  return (
    <Link
      href={href}
      className={cn(
        'group flex w-full flex-col gap-2.5 outline-none transition-transform duration-300 ease-out hover:-translate-y-1.5',
        className,
      )}
    >
      <TiltPoster>
        {item.posterPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.posterPath}
            alt={item.title}
            className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-110"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-neutral-500">
            {item.title}
          </div>
        )}
        <RatingBadge rating={item.rating} />
      </TiltPoster>
      <div className="flex flex-col gap-1 px-0.5">
        <p className="truncate text-sm font-medium text-neutral-100 transition-colors group-hover:text-white">
          {item.title}
        </p>
        <span className="text-xs text-neutral-500">
          {getYear(item.releaseDate)}
        </span>
        {showReasons && item.recommendation.reasons.length > 0 && (
          <ul className="flex flex-col gap-0.5">
            {item.recommendation.reasons.slice(0, 2).map((reason) => (
              <li key={reason} className="truncate text-xs text-red-400/90">
                {reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Link>
  );
}
