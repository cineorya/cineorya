import Link from 'next/link';
import { Star } from 'lucide-react';
import { MovieCard as MovieCardType } from '@/types/catalog';
import { cn } from '@/lib/utils';
import { TiltPoster } from '@/components/fx/tilt-poster';

function getYear(releaseDate: string | null): string {
  if (!releaseDate) return '—';
  const year = new Date(releaseDate).getFullYear();
  return Number.isNaN(year) ? '—' : String(year);
}

export function RatingBadge({ rating }: { rating: number }) {
  if (rating <= 0) return null;
  return (
    <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-yellow-300 ring-1 ring-white/10 backdrop-blur-md transition-transform duration-300 group-hover:scale-110">
      <Star className="h-3 w-3 fill-current" />
      {rating.toFixed(1)}
    </span>
  );
}

export function MovieCard({
  card,
  className,
}: {
  card: MovieCardType;
  className?: string;
}) {
  const href = `/${card.mediaType === 'movie' ? 'movies' : 'tv'}/${card.tmdbId}`;

  return (
    <Link
      href={href}
      className={cn(
        'group flex w-full flex-col gap-2.5 outline-none transition-transform duration-300 ease-out hover:-translate-y-1.5',
        className,
      )}
    >
      <TiltPoster>
        {card.posterPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.posterPath}
            alt={card.title}
            className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-110"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-neutral-500">
            {card.title}
          </div>
        )}
        <RatingBadge rating={card.rating} />
      </TiltPoster>
      <div className="flex flex-col gap-0.5 px-0.5">
        <p className="truncate text-sm font-medium text-neutral-100 transition-colors group-hover:text-white">
          {card.title}
        </p>
        <span className="text-xs text-neutral-500">
          {getYear(card.releaseDate)}
        </span>
      </div>
    </Link>
  );
}
