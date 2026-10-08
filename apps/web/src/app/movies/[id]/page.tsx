'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Clock, Play, Star } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { RatingPanel } from '@/components/rating/rating-panel';
import { RatingSection } from '@/components/rating/rating-section';
import { WatchlistPanel } from '@/components/watchlist/watchlist-panel';
import { FavoriteButton } from '@/components/favorite/favorite-button';

function getYear(date: string | null): string | null {
  if (!date) return null;
  const year = new Date(date).getFullYear();
  return Number.isNaN(year) ? null : String(year);
}

function formatRuntime(minutes: number | null): string | null {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function MovieDetailsPage() {
  const params = useParams<{ id: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['movie', params.id],
    queryFn: () => api.getMovieDetails(params.id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Skeleton className="mb-6 h-80 w-full" />
        <Skeleton className="mb-2 h-8 w-1/2" />
        <Skeleton className="h-4 w-1/4" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <ErrorState message="Failed to load this movie." />
      </div>
    );
  }

  const year = getYear(data.releaseDate);
  const runtime = formatRuntime(data.runtime);

  return (
    <div>
      <div className="relative h-56 w-full overflow-hidden sm:h-80 md:h-96">
        {data.backdropPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={data.backdropPath}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-neutral-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/70 to-transparent" />
      </div>

      <div className="mx-auto -mt-24 flex max-w-5xl flex-col gap-6 px-4 sm:-mt-32 sm:flex-row sm:px-6">
        <div className="w-40 flex-shrink-0 overflow-hidden rounded-lg shadow-xl ring-1 ring-white/10 sm:w-56">
          {data.posterPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.posterPath}
              alt={data.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[2/3] items-center justify-center bg-neutral-800 p-4 text-center text-sm text-neutral-500">
              {data.title}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-4 pt-2">
          <div>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              {data.title}
            </h1>
            {data.originalTitle !== data.title && (
              <p className="text-sm text-neutral-500">
                {data.originalTitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-400">
            {year && <span>{year}</span>}
            {runtime && (
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {runtime}
              </span>
            )}
            {data.rating > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="text-xs uppercase tracking-wide text-neutral-500">
                  TMDB Rating
                </span>
                <span className="flex items-center gap-1 text-yellow-400">
                  <Star className="h-4 w-4 fill-current" />
                  {data.rating.toFixed(1)}
                </span>
                <span className="text-neutral-500">
                  ({data.voteCount.toLocaleString()})
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {data.genres.map((genre) => (
              <Badge key={genre.id}>{genre.name}</Badge>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <RatingPanel tmdbId={data.tmdbId} mediaType="MOVIE" />
            <WatchlistPanel tmdbId={data.tmdbId} mediaType="MOVIE" />
            <FavoriteButton tmdbId={data.tmdbId} mediaType="MOVIE" />
            {data.trailerUrl && (
              <a
                href={data.trailerUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: 'secondary' }))}
              >
                <Play className="h-4 w-4" />
                Trailer
              </a>
            )}
          </div>

          <p className="max-w-3xl text-neutral-300">{data.overview}</p>

          {data.director && (
            <p className="text-sm text-neutral-400">
              Director:{' '}
              <span className="text-neutral-200">{data.director.name}</span>
            </p>
          )}

          {data.productionCountries.length > 0 && (
            <p className="text-sm text-neutral-400">
              {data.productionCountries.join(', ')}
            </p>
          )}
        </div>
      </div>

      {data.cast.length > 0 && (
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
          <h2 className="mb-4 text-xl font-semibold text-white">Cast</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {data.cast.map((member) => (
              <div
                key={member.id}
                className="flex w-28 flex-shrink-0 flex-col gap-2 text-center"
              >
                <div className="aspect-square overflow-hidden rounded-full bg-neutral-800">
                  {member.profilePath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={member.profilePath}
                      alt={member.name}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <p className="text-xs font-medium text-neutral-200">
                  {member.name}
                </p>
                {member.character && (
                  <p className="text-xs text-neutral-500">
                    {member.character}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <RatingSection tmdbId={data.tmdbId} mediaType="movie" />
      </div>
    </div>
  );
}
