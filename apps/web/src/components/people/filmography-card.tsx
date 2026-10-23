import Link from 'next/link';
import { MovieCard as MovieCardType } from '@/types/catalog';
import { cn } from '@/lib/utils';

function getYear(releaseDate: string | null): string {
  if (!releaseDate) return '—';
  const year = new Date(releaseDate).getFullYear();
  return Number.isNaN(year) ? '—' : String(year);
}

export function FilmographyCard({
  card,
  subtitle,
  className,
}: {
  card: MovieCardType;
  subtitle?: string | null;
  className?: string;
}) {
  const href = `/${card.mediaType === 'movie' ? 'movies' : 'tv'}/${card.tmdbId}`;

  return (
    <Link
      href={href}
      className={cn('group flex w-32 flex-shrink-0 flex-col gap-2', className)}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-neutral-800 ring-1 ring-white/5 transition group-hover:ring-red-500/60">
        {card.posterPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.posterPath}
            alt={card.title}
            className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-neutral-500">
            {card.title}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="truncate text-xs font-medium text-neutral-100">
          {card.title}
        </p>
        {subtitle && (
          <p className="truncate text-xs text-neutral-500">{subtitle}</p>
        )}
        <p className="text-xs text-neutral-500">{getYear(card.releaseDate)}</p>
      </div>
    </Link>
  );
}
