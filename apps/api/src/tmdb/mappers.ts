import {
  TmdbCredits,
  TmdbMovieDetails,
  TmdbMovieSummary,
  TmdbMultiSearchResult,
  TmdbTvDetails,
  TmdbTvSummary,
  TmdbVideosResponse,
} from './types/tmdb-raw.types';
import { CastMember, MovieCard, MovieDetails, TvDetails } from './types/catalog.types';

const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';
const POSTER_SIZE = 'w500';
const BACKDROP_SIZE = 'w1280';
const PROFILE_SIZE = 'w185';

function imageUrl(path: string | null, size: string): string | null {
  return path ? `${IMAGE_BASE_URL}/${size}${path}` : null;
}

export function toMovieCard(movie: TmdbMovieSummary): MovieCard {
  return {
    tmdbId: movie.id,
    mediaType: 'movie',
    title: movie.title,
    overview: movie.overview ?? '',
    posterPath: imageUrl(movie.poster_path, POSTER_SIZE),
    backdropPath: imageUrl(movie.backdrop_path, BACKDROP_SIZE),
    releaseDate: movie.release_date ?? null,
    rating: movie.vote_average ?? 0,
  };
}

export function toTvCard(tv: TmdbTvSummary): MovieCard {
  return {
    tmdbId: tv.id,
    mediaType: 'tv',
    title: tv.name,
    overview: tv.overview ?? '',
    posterPath: imageUrl(tv.poster_path, POSTER_SIZE),
    backdropPath: imageUrl(tv.backdrop_path, BACKDROP_SIZE),
    releaseDate: tv.first_air_date ?? null,
    rating: tv.vote_average ?? 0,
  };
}

export function toSearchResultCard(
  item: TmdbMultiSearchResult,
): MovieCard | null {
  if (item.media_type !== 'movie' && item.media_type !== 'tv') {
    return null;
  }

  const isMovie = item.media_type === 'movie';
  return {
    tmdbId: item.id,
    mediaType: item.media_type,
    title: (isMovie ? item.title : item.name) ?? '',
    overview: item.overview ?? '',
    posterPath: imageUrl(item.poster_path, POSTER_SIZE),
    backdropPath: imageUrl(item.backdrop_path, BACKDROP_SIZE),
    releaseDate: (isMovie ? item.release_date : item.first_air_date) ?? null,
    rating: item.vote_average ?? 0,
  };
}

function mapCast(credits?: TmdbCredits): CastMember[] {
  return (credits?.cast ?? [])
    .slice(0, 12)
    .map((member) => ({
      id: member.id,
      name: member.name,
      character: member.character ?? null,
      profilePath: imageUrl(member.profile_path, PROFILE_SIZE),
    }));
}

function findTrailerUrl(videos?: TmdbVideosResponse): string | null {
  const trailer = (videos?.results ?? []).find(
    (video) =>
      video.site === 'YouTube' &&
      video.type === 'Trailer' &&
      video.official !== false,
  );
  return trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null;
}

export function toMovieDetails(movie: TmdbMovieDetails): MovieDetails {
  const director = (movie.credits?.crew ?? []).find(
    (member) => member.job === 'Director',
  );

  return {
    tmdbId: movie.id,
    mediaType: 'movie',
    title: movie.title,
    originalTitle: movie.original_title ?? movie.title,
    overview: movie.overview ?? '',
    posterPath: imageUrl(movie.poster_path, POSTER_SIZE),
    backdropPath: imageUrl(movie.backdrop_path, BACKDROP_SIZE),
    releaseDate: movie.release_date ?? null,
    runtime: movie.runtime ?? null,
    genres: (movie.genres ?? []).map((g) => ({ id: g.id, name: g.name })),
    rating: movie.vote_average ?? 0,
    voteCount: movie.vote_count ?? 0,
    productionCountries: (movie.production_countries ?? []).map(
      (c) => c.name,
    ),
    cast: mapCast(movie.credits),
    director: director ? { id: director.id, name: director.name } : null,
    trailerUrl: findTrailerUrl(movie.videos),
  };
}

export function toTvDetails(tv: TmdbTvDetails): TvDetails {
  return {
    tmdbId: tv.id,
    mediaType: 'tv',
    title: tv.name,
    originalTitle: tv.original_name ?? tv.name,
    overview: tv.overview ?? '',
    posterPath: imageUrl(tv.poster_path, POSTER_SIZE),
    backdropPath: imageUrl(tv.backdrop_path, BACKDROP_SIZE),
    firstAirDate: tv.first_air_date ?? null,
    numberOfSeasons: tv.number_of_seasons ?? 0,
    numberOfEpisodes: tv.number_of_episodes ?? 0,
    genres: (tv.genres ?? []).map((g) => ({ id: g.id, name: g.name })),
    rating: tv.vote_average ?? 0,
    voteCount: tv.vote_count ?? 0,
    cast: mapCast(tv.credits),
    creators: (tv.created_by ?? []).map((c) => ({ id: c.id, name: c.name })),
    trailerUrl: findTrailerUrl(tv.videos),
  };
}
