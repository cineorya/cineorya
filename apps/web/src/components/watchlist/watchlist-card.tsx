import Link from 'next/link';
import { WatchlistItem } from '@/types/watchlist';
import { Badge } from '@/components/ui/badge';

const STATUS_LABEL: Record<WatchlistItem['status'], string> = {
  PLANNED: 'Want to Watch',
  WATCHING: 'Watching',
  WATCHED: 'Watched',
};

function getYear(releaseDate: string | null): string {
  if (!releaseDate) return '—';
  const year = new Date(releaseDate).getFullYear();
  return Number.isNaN(year) ? '—' : String(year);
}

export function WatchlistCard({ item }: { item: WatchlistItem }) {
  const href = `/${item.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${item.tmdbId}`;

  return (
    <Link href={href} className="group flex w-full flex-col gap-2">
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
        <p className="truncate text-sm font-medium text-neutral-100">
          {item.title}
        </p>
        <div className="flex items-center gap-2 text-xs text-neutral-400">
          <span>{getYear(item.releaseDate)}</span>
          <Badge>{STATUS_LABEL[item.status]}</Badge>
        </div>
        {item.mediaType === 'TV' && item.status === 'WATCHING' && item.currentSeason && (
          <p className="text-xs text-neutral-500">
            Season {item.currentSeason}
            {item.currentEpisode ? ` • Episode ${item.currentEpisode}` : ''}
          </p>
        )}
      </div>
    </Link>
  );
}
