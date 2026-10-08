import Link from 'next/link';
import { RecentlyWatchedEntry } from '@/types/profile';

export function RecentlyWatchedList({
  items,
}: {
  items: RecentlyWatchedEntry[];
}) {
  if (items.length === 0) {
    return <p className="text-sm text-neutral-500">Nothing watched yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => {
        const href = `/${item.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${item.tmdbId}`;
        return (
          <Link
            key={`${item.mediaType}-${item.tmdbId}`}
            href={href}
            className="flex items-center gap-3 rounded-lg border border-neutral-800 bg-neutral-900/40 p-3 hover:bg-neutral-900"
          >
            <div className="h-16 w-11 flex-shrink-0 overflow-hidden rounded bg-neutral-800">
              {item.posterPath && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.posterPath}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <p className="truncate text-sm font-medium text-neutral-100">
              {item.title}
            </p>
          </Link>
        );
      })}
    </div>
  );
}
