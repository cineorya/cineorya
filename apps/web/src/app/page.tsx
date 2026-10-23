'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { MovieRow, MovieRowSkeleton } from '@/components/movie-row';
import { ErrorState } from '@/components/error-state';
import { FriendsActivityFeed } from '@/components/feed/friends-activity-feed';
import { RecommendationCard } from '@/components/recommendations/recommendation-card';
import { Skeleton } from '@/components/ui/skeleton';

const HOME_RECOMMENDATIONS_COUNT = 8;

function RecommendationsSection() {
  const { isAuthenticated } = useAuth();

  const query = useQuery({
    queryKey: ['recommendations', 'home'],
    queryFn: () => api.getRecommendations({ limit: HOME_RECOMMENDATIONS_COUNT }),
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-semibold text-white">Recommended for You</h2>
        <Link
          href="/recommendations"
          className="text-sm font-medium text-red-400 hover:text-red-300"
        >
          View all recommendations
        </Link>
      </div>

      {query.isLoading && <MovieRowSkeleton />}

      {query.isError && (
        <ErrorState message="Failed to load recommendations." />
      )}

      {query.data && query.data.results.length === 0 && (
        <p className="text-sm text-neutral-500">
          Rate a few titles or add favorite genres to get recommendations.
        </p>
      )}

      {query.data && query.data.results.length > 0 && (
        <div className="flex gap-4 overflow-x-auto px-1 pb-6 pt-1">
          {query.data.results.map((item) => (
            <RecommendationCard
              key={`${item.mediaType}-${item.tmdbId}`}
              item={item}
              className="w-40 flex-shrink-0 sm:w-48"
              showReasons={false}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function FriendsActivitySection() {
  const { isAuthenticated } = useAuth();

  const friendsQuery = useQuery({
    queryKey: ['friends'],
    queryFn: api.getFriends,
    enabled: isAuthenticated,
  });
  const feedQuery = useQuery({
    queryKey: ['feed'],
    queryFn: () => api.getFeed(),
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold text-white">Friends Activity</h2>

      {(friendsQuery.isLoading || feedQuery.isLoading) && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      )}

      {feedQuery.isError && (
        <ErrorState message="Failed to load friends activity." />
      )}

      {friendsQuery.data && feedQuery.data && (
        <>
          {friendsQuery.data.length === 0 ? (
            <p className="text-sm text-neutral-500">
              Add friends to see their activity here.
            </p>
          ) : feedQuery.data.results.length === 0 ? (
            <p className="text-sm text-neutral-500">No activity yet.</p>
          ) : (
            <FriendsActivityFeed items={feedQuery.data.results} />
          )}
        </>
      )}
    </section>
  );
}

export default function HomePage() {
  const trending = useQuery({
    queryKey: ['trending', 'movies', 'day'],
    queryFn: () => api.getTrendingMovies('day'),
  });
  const popularMovies = useQuery({
    queryKey: ['popular', 'movies'],
    queryFn: () => api.getPopularMovies(),
  });
  const popularTv = useQuery({
    queryKey: ['popular', 'tv'],
    queryFn: () => api.getPopularTv(),
  });

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-10 sm:px-6">
      <section className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-white sm:text-4xl">
          Welcome to Cineorya
        </h1>
        <p className="max-w-2xl text-neutral-400">
          Discover, rate and track movies and TV shows — all in one place.
        </p>
      </section>

      <RecommendationsSection />

      <FriendsActivitySection />

      {trending.isLoading && <MovieRowSkeleton />}
      {trending.isError && <ErrorState message="Failed to load trending titles." />}
      {trending.data && (
        <MovieRow title="Trending" cards={trending.data.results} />
      )}

      {popularMovies.isLoading && <MovieRowSkeleton />}
      {popularMovies.isError && (
        <ErrorState message="Failed to load popular movies." />
      )}
      {popularMovies.data && (
        <MovieRow title="Popular Movies" cards={popularMovies.data.results} />
      )}

      {popularTv.isLoading && <MovieRowSkeleton />}
      {popularTv.isError && (
        <ErrorState message="Failed to load popular TV shows." />
      )}
      {popularTv.data && (
        <MovieRow title="Popular TV Shows" cards={popularTv.data.results} />
      )}
    </div>
  );
}
