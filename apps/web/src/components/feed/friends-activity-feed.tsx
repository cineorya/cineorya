import Link from 'next/link';
import { User as UserIcon } from 'lucide-react';
import { FeedItem } from '@/types/feed';

function actionLabel(item: FeedItem): string {
  switch (item.type) {
    case 'RATED_TITLE':
      return `Rated ${item.ratingValue}/10`;
    case 'ADDED_TO_WATCHLIST':
      return 'Added to watchlist';
    case 'STARTED_WATCHING':
      return 'Watching';
    case 'WATCHED_TITLE':
      return 'Watched';
    case 'FAVORITED_TITLE':
      return 'Favorited';
    default:
      return '';
  }
}

// Poster-first cards ("what your friends are watching"), matching the look
// of the other home-page rows (Recommended, Trending, Popular) — rather
// than a sentence-per-row activity list.
export function FriendsActivityFeed({ items }: { items: FeedItem[] }) {
  return (
    <div className="flex gap-4 overflow-x-auto px-1 pb-6 pt-1">
      {items.map((item) => {
        const href = `/${item.title.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${item.title.tmdbId}`;

        return (
          <div key={item.id} className="flex w-40 flex-shrink-0 flex-col gap-2 sm:w-48">
            <Link
              href={href}
              className="group relative block aspect-[2/3] w-full overflow-hidden rounded-lg bg-neutral-800 ring-1 ring-white/5 transition hover:ring-red-500/60"
            >
              {item.title.posterPath ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.title.posterPath}
                  alt={item.title.title}
                  className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-neutral-500">
                  {item.title.title}
                </div>
              )}
            </Link>

            <Link href={href} className="truncate text-sm font-medium text-neutral-100 hover:text-white">
              {item.title.title}
            </Link>
            <p className="text-xs text-red-400/90">{actionLabel(item)}</p>

            <Link
              href={`/users/${item.user.username}`}
              className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white"
            >
              <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
                {item.user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.user.avatarUrl}
                    alt={item.user.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserIcon className="h-3 w-3 text-neutral-500" />
                )}
              </span>
              <span className="truncate font-medium text-neutral-300">
                {item.user.username}
              </span>
            </Link>
          </div>
        );
      })}
    </div>
  );
}
