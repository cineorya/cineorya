'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { WatchlistCard } from '@/components/watchlist/watchlist-card';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { WatchStatus } from '@/types/watchlist';

const STATUS_TABS: { value: WatchStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'PLANNED', label: 'Want to Watch' },
  { value: 'WATCHING', label: 'Watching' },
  { value: 'WATCHED', label: 'Watched' },
];

const MEDIA_TABS: { value: 'ALL' | 'MOVIE' | 'TV'; label: string }[] = [
  { value: 'ALL', label: 'All Types' },
  { value: 'MOVIE', label: 'Movies' },
  { value: 'TV', label: 'TV Shows' },
];

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="aspect-[2/3] w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export default function WatchlistPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<WatchStatus | 'ALL'>('ALL');
  const [mediaType, setMediaType] = useState<'ALL' | 'MOVIE' | 'TV'>('ALL');
  const [page, setPage] = useState(1);

  const watchlistQuery = useQuery({
    queryKey: ['watchlist', status, mediaType, page],
    queryFn: () =>
      api.getWatchlist({
        status: status === 'ALL' ? undefined : status,
        mediaType: mediaType === 'ALL' ? undefined : mediaType,
        page,
      }),
    enabled: isAuthenticated,
  });

  const handleStatusChange = (value: WatchStatus | 'ALL') => {
    setStatus(value);
    setPage(1);
  };

  const handleMediaTypeChange = (value: 'ALL' | 'MOVIE' | 'TV') => {
    setMediaType(value);
    setPage(1);
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <GridSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-white">Your Watchlist</h1>
        <p className="text-neutral-400">
          Log in to keep track of movies and TV shows you want to watch.
        </p>
        <Link
          href={`/login?redirect=${encodeURIComponent('/watchlist')}`}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Log in
        </Link>
      </div>
    );
  }

  const isUnfiltered = status === 'ALL' && mediaType === 'ALL';
  const isCompletelyEmpty =
    watchlistQuery.data?.results.length === 0 && isUnfiltered;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Your Watchlist</h1>

      {!isCompletelyEmpty && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleStatusChange(tab.value)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                  status === tab.value
                    ? 'bg-red-600 text-white'
                    : 'bg-neutral-800 text-neutral-400 hover:text-white',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {MEDIA_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleMediaTypeChange(tab.value)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  mediaType === tab.value
                    ? 'border-red-500 text-white'
                    : 'border-neutral-700 text-neutral-500 hover:text-white',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {watchlistQuery.isLoading && <GridSkeleton />}

      {watchlistQuery.isError && (
        <ErrorState message="Failed to load your watchlist." />
      )}

      {isCompletelyEmpty && (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <p className="text-neutral-500">Your watchlist is empty.</p>
          <Link
            href="/movies"
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
          >
            Browse Movies
          </Link>
        </div>
      )}

      {watchlistQuery.data &&
        watchlistQuery.data.results.length === 0 &&
        !isUnfiltered && (
          <p className="py-16 text-center text-neutral-500">
            No titles match these filters.
          </p>
        )}

      {watchlistQuery.data && watchlistQuery.data.results.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {watchlistQuery.data.results.map((item) => (
              <WatchlistCard key={item.id} item={item} />
            ))}
          </div>
          <Pagination
            page={watchlistQuery.data.page}
            totalPages={watchlistQuery.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
