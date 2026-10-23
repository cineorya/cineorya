import {
  TmdbCredits,
  TmdbMovieDetails,
  TmdbMovieSummary,
  TmdbMultiSearchResult,
  TmdbPersonDetails,
  TmdbPersonMovieCastCredit,
  TmdbPersonMovieCrewCredit,
  TmdbPersonSearchResult,
  TmdbPersonTvCastCredit,
  TmdbPersonTvCrewCredit,
  TmdbTvDetails,
  TmdbTvSummary,
  TmdbVideosResponse,
} from './types/tmdb-raw.types';
import {
  CastMember,
  MovieCard,
  MovieDetails,
  PersonCard,
  PersonCreditItem,
  PersonDetails,
  TvDetails,
} from './types/catalog.types';

const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';
const POSTER_SIZE = 'w500';
const BACKDROP_SIZE = 'w1280';
const PROFILE_SIZE = 'w185';
const PROFILE_LARGE_SIZE = 'h632';
const KNOWN_FOR_LIMIT = 10;
const CREDITS_LIMIT = 50;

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

function byReleaseDateDesc(
  a: { releaseDate: string | null },
  b: { releaseDate: string | null },
): number {
  if (!a.releaseDate && !b.releaseDate) return 0;
  if (!a.releaseDate) return 1;
  if (!b.releaseDate) return -1;
  return b.releaseDate.localeCompare(a.releaseDate);
}

function toPersonCreditItem(
  card: MovieCard,
  character: string | null,
  job: string | null,
): PersonCreditItem {
  return { ...card, character, job };
}

/**
 * Builds a person's "Known For" shelf from ALL their credits — acting AND
 * crew (directing/writing/etc). TMDB's /person details endpoint doesn't
 * return one itself (that field only exists on multi-search results), so
 * this picks the most-voted-on titles as a reasonable stand-in, the same
 * heuristic most TMDB clients use. Crew credits matter here just as much as
 * cast ones — a director like Christopher Nolan is "known for" Interstellar
 * because he directed it, not because of any acting credit — and a title a
 * person both acted in and crewed on (e.g. directed and starred) must only
 * count once.
 */
function toKnownFor(
  movieCast: TmdbPersonMovieCastCredit[],
  movieCrew: TmdbPersonMovieCrewCredit[],
  tvCast: TmdbPersonTvCastCredit[],
  tvCrew: TmdbPersonTvCrewCredit[],
): MovieCard[] {
  const combined = [
    ...movieCast.map((credit) => ({ credit, mediaType: 'movie' as const })),
    ...movieCrew.map((credit) => ({ credit, mediaType: 'movie' as const })),
    ...tvCast.map((credit) => ({ credit, mediaType: 'tv' as const })),
    ...tvCrew.map((credit) => ({ credit, mediaType: 'tv' as const })),
  ];

  const seen = new Set<string>();
  const deduped = combined.filter(({ credit, mediaType }) => {
    const key = `${mediaType}:${credit.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return deduped
    .sort((a, b) => (b.credit.vote_count ?? 0) - (a.credit.vote_count ?? 0))
    .slice(0, KNOWN_FOR_LIMIT)
    .map(({ credit, mediaType }) =>
      mediaType === 'movie'
        ? toMovieCard(credit as TmdbMovieSummary)
        : toTvCard(credit as TmdbTvSummary),
    );
}

export function toPersonDetails(person: TmdbPersonDetails): PersonDetails {
  const movieCast = person.movie_credits?.cast ?? [];
  const movieCrew = person.movie_credits?.crew ?? [];
  const tvCast = person.tv_credits?.cast ?? [];
  const tvCrew = person.tv_credits?.crew ?? [];

  const movieActing = movieCast
    .map((credit) => toPersonCreditItem(toMovieCard(credit), credit.character ?? null, null))
    .sort(byReleaseDateDesc)
    .slice(0, CREDITS_LIMIT);

  const movieCrewCredits = movieCrew
    .map((credit: TmdbPersonMovieCrewCredit) =>
      toPersonCreditItem(toMovieCard(credit), null, credit.job ?? null),
    )
    .sort(byReleaseDateDesc)
    .slice(0, CREDITS_LIMIT);

  const tvActing = tvCast
    .map((credit) => toPersonCreditItem(toTvCard(credit), credit.character ?? null, null))
    .sort(byReleaseDateDesc)
    .slice(0, CREDITS_LIMIT);

  const tvCrewCredits = tvCrew
    .map((credit: TmdbPersonTvCrewCredit) =>
      toPersonCreditItem(toTvCard(credit), null, credit.job ?? null),
    )
    .sort(byReleaseDateDesc)
    .slice(0, CREDITS_LIMIT);

  return {
    tmdbId: person.id,
    name: person.name,
    profilePath: imageUrl(person.profile_path, PROFILE_LARGE_SIZE),
    biography: person.biography?.trim() ? person.biography.trim() : null,
    birthday: person.birthday ?? null,
    deathday: person.deathday ?? null,
    placeOfBirth: person.place_of_birth ?? null,
    knownForDepartment: person.known_for_department ?? null,
    popularity: person.popularity ?? 0,
    knownFor: toKnownFor(movieCast, movieCrew, tvCast, tvCrew),
    movieCredits: { acting: movieActing, crew: movieCrewCredits },
    tvCredits: { acting: tvActing, crew: tvCrewCredits },
  };
}

export function toPersonSearchCard(person: TmdbPersonSearchResult): PersonCard {
  return {
    tmdbId: person.id,
    name: person.name,
    profilePath: imageUrl(person.profile_path, PROFILE_SIZE),
    knownForDepartment: person.known_for_department ?? null,
    knownFor: (person.known_for ?? [])
      .map((item) => item.title ?? item.name ?? null)
      .filter((title): title is string => !!title)
      .slice(0, 3),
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
