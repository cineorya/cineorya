'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  Carousel,
  MovieRow,
  MovieRowSkeleton,
  SectionTitle,
} from '@/components/movie-row';
import { HomeHero, HomeHeroSkeleton } from '@/components/home-hero';
import { Reveal } from '@/components/fx/reveal';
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
    <Reveal as="section">
      <SectionTitle
        action={
          <Link
            href="/recommendations"
            className="group text-sm font-medium text-red-400 transition-colors hover:text-red-300"
          >
            View all{' '}
            <span className="inline-block transition-transform duration-300 group-hover:translate-x-1">
              →
            </span>
          </Link>
        }
      >
        Recommended for You
      </SectionTitle>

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
        <Carousel>
          {query.data.results.map((item) => (
            <RecommendationCard
              key={`${item.mediaType}-${item.tmdbId}`}
              item={item}
              className="w-40 flex-shrink-0 sm:w-48"
              showReasons={false}
            />
          ))}
        </Carousel>
      )}
    </Reveal>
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
    <Reveal as="section">
      <SectionTitle>Friends Activity</SectionTitle>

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
    </Reveal>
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
    <div className="flex flex-col">
      <div className="lg:-mt-16">
        {trending.isLoading && <HomeHeroSkeleton />}
        {trending.data && <HomeHero cards={trending.data.results} />}
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-14 px-4 pb-16 pt-6 sm:px-6">
        <Reveal className="flex flex-col gap-3">
          <h2 className="text-gradient text-3xl font-black tracking-tight sm:text-5xl">
            Your next favorite film is here.
          </h2>
          <p className="max-w-2xl text-neutral-400 sm:text-lg">
            Discover, rate and track movies and TV shows — all in one place.
          </p>
        </Reveal>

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
    </div>
  );
}
