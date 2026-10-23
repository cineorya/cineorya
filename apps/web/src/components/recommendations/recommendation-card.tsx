import Link from 'next/link';
import { Star } from 'lucide-react';
import { RecommendationItem } from '@/types/recommendations';
import { cn } from '@/lib/utils';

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
    <Link href={href} className={cn('group flex w-full flex-col gap-2', className)}>
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-neutral-800 ring-1 ring-white/5 transition group-hover:ring-red-500/60">
        {item.posterPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.posterPath}
            alt={item.title}
            className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-neutral-500">
            {item.title}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <p className="truncate text-sm font-medium text-neutral-100">{item.title}</p>
        <div className="flex items-center gap-2 text-xs text-neutral-400">
          <span>{getYear(item.releaseDate)}</span>
          {item.rating > 0 && (
            <span className="flex items-center gap-1 text-yellow-400">
              <Star className="h-3 w-3 fill-current" />
              {item.rating.toFixed(1)}
            </span>
          )}
        </div>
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
