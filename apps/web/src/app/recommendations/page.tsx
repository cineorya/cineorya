'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { RecommendationCard } from '@/components/recommendations/recommendation-card';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type Filter = 'all' | 'MOVIE' | 'TV';

function CardsSkeleton() {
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

export default function RecommendationsPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['recommendations', filter, page],
    queryFn: () =>
      api.getRecommendations({
        page,
        limit: 20,
        mediaType: filter === 'all' ? undefined : filter,
      }),
    enabled: isAuthenticated,
  });

  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'MOVIE', label: 'Movies' },
    { value: 'TV', label: 'TV Shows' },
  ];

  const handleFilterChange = (value: Filter) => {
    setFilter(value);
    setPage(1);
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-white">Recommended for You</h1>
        <p className="text-neutral-400">
          Log in to get personalized movie and TV recommendations.
        </p>
        <Link
          href={`/login?redirect=${encodeURIComponent('/recommendations')}`}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Log in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="mb-1 text-2xl font-bold text-white">Recommended for You</h1>
        <p className="text-sm text-neutral-400">
          Based on your favorite genres, ratings, and what your friends love.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => handleFilterChange(f.value)}
            className={cn(
              'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
              filter === f.value
                ? 'bg-red-600 text-white'
                : 'bg-neutral-800 text-neutral-400 hover:text-white',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {query.isLoading && <CardsSkeleton />}

      {query.isError && (
        <ErrorState message="Failed to load recommendations." />
      )}

      {query.data && query.data.results.length === 0 && (
        <p className="py-12 text-center text-sm text-neutral-500">
          Nothing to recommend yet — rate a few titles or add some favorite genres.
        </p>
      )}

      {query.data && query.data.results.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {query.data.results.map((item) => (
              <RecommendationCard
                key={`${item.mediaType}-${item.tmdbId}`}
                item={item}
              />
            ))}
          </div>

          <Pagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
