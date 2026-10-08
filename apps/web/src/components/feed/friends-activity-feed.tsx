import Link from 'next/link';
import { User as UserIcon } from 'lucide-react';
import { FeedItem } from '@/types/feed';

function describeActivity(item: FeedItem): React.ReactNode {
  switch (item.type) {
    case 'RATED_TITLE':
      return (
        <>
          rated <strong className="font-semibold text-white">{item.title.title}</strong>{' '}
          {item.ratingValue}/10
        </>
      );
    case 'ADDED_TO_WATCHLIST':
      return (
        <>
          added <strong className="font-semibold text-white">{item.title.title}</strong> to
          their watchlist
        </>
      );
    case 'STARTED_WATCHING':
      return (
        <>
          started watching{' '}
          <strong className="font-semibold text-white">{item.title.title}</strong>
        </>
      );
    case 'WATCHED_TITLE':
      return (
        <>
          watched <strong className="font-semibold text-white">{item.title.title}</strong>
        </>
      );
    case 'FAVORITED_TITLE':
      return (
        <>
          favorited <strong className="font-semibold text-white">{item.title.title}</strong>
        </>
      );
    default:
      return null;
  }
}

function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60_000);

  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function FriendsActivityFeed({ items }: { items: FeedItem[] }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => {
        const href = `/${item.title.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${item.title.tmdbId}`;
        return (
          <div
            key={item.id}
            className="flex items-center gap-3 rounded-lg border border-neutral-800 bg-neutral-900/40 p-3"
          >
            <Link href={`/users/${item.user.username}`} className="flex-shrink-0">
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
                {item.user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.user.avatarUrl}
                    alt={item.user.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserIcon className="h-4 w-4 text-neutral-500" />
                )}
              </div>
            </Link>

            <div className="flex flex-1 flex-col gap-0.5 text-sm text-neutral-300">
              <p>
                <Link
                  href={`/users/${item.user.username}`}
                  className="font-medium text-neutral-100 hover:text-white"
                >
                  {item.user.username}
                </Link>{' '}
                {describeActivity(item)}
              </p>
              <span className="text-xs text-neutral-500">
                {formatRelativeTime(item.createdAt)}
              </span>
            </div>

            <Link href={href} className="h-14 w-10 flex-shrink-0 overflow-hidden rounded bg-neutral-800">
              {item.title.posterPath && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.title.posterPath}
                  alt={item.title.title}
                  className="h-full w-full object-cover"
                />
              )}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
