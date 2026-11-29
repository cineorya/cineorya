'use client';

import Link from 'next/link';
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
import { DetailBackdrop } from '@/components/fx/detail-backdrop';
import { Reveal } from '@/components/fx/reveal';
import { Carousel } from '@/components/movie-row';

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
    <div className="relative isolate">
      <DetailBackdrop src={data.backdropPath} />
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 pt-16 sm:flex-row sm:px-6 sm:pt-28">
        <div className="aspect-[2/3] w-40 flex-shrink-0 self-start animate-fade-up overflow-hidden rounded-2xl shadow-2xl shadow-black/70 ring-1 ring-white/15 transition-transform duration-500 hover:scale-[1.03] hover:-rotate-1 sm:w-64">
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

        <div className="stagger flex flex-1 flex-col gap-5 pt-2">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow-xl sm:text-5xl">
              {data.title}
            </h1>
            {data.originalTitle !== data.title && (
              <p className="text-sm text-neutral-500">
                {data.originalTitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-200 drop-shadow">
            {year && <span>{year}</span>}
            {runtime && (
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {runtime}
              </span>
            )}
            {data.rating > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="text-xs uppercase tracking-wide text-neutral-300">
                  TMDB Rating
                </span>
                <span className="flex items-center gap-1 text-yellow-400">
                  <Star className="h-4 w-4 fill-current" />
                  {data.rating.toFixed(1)}
                </span>
                <span className="text-neutral-400">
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

          <p className="max-w-3xl text-base leading-relaxed text-neutral-200 sm:text-lg">
            {data.overview}
          </p>

          {data.director && (
            <p className="text-sm text-neutral-400">
              Director:{' '}
              <Link
                href={`/people/${data.director.id}`}
                className="text-neutral-200 hover:text-red-400"
              >
                {data.director.name}
              </Link>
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
        <Reveal className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <h2 className="mb-4 flex items-center gap-3 text-xl font-semibold tracking-tight text-white sm:text-2xl">
            <span className="h-6 w-1 rounded-full bg-gradient-to-b from-red-500 to-amber-400" />
            Cast
          </h2>
          <Carousel>
            {data.cast.map((member) => (
              <Link
                href={`/people/${member.id}`}
                key={member.id}
                className="group flex w-28 flex-shrink-0 flex-col gap-2 text-center"
              >
                <div className="aspect-square overflow-hidden rounded-full bg-neutral-800 ring-2 ring-white/5 transition-all duration-300 group-hover:scale-105 group-hover:ring-red-500/70 group-hover:shadow-lg group-hover:shadow-red-900/50">
                  {member.profilePath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={member.profilePath}
                      alt={member.name}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <p className="text-xs font-medium text-neutral-200 group-hover:text-red-400">
                  {member.name}
                </p>
                {member.character && (
                  <p className="text-xs text-neutral-500">
                    {member.character}
                  </p>
                )}
              </Link>
            ))}
          </Carousel>
        </Reveal>
      )}

      <Reveal className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <RatingSection tmdbId={data.tmdbId} mediaType="movie" />
      </Reveal>
    </div>
  );
}
