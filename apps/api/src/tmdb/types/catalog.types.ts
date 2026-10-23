// Cineorya's own normalized shapes returned to the frontend.
// The frontend never sees raw TMDB response structures.

export type MediaType = 'movie' | 'tv';

export interface MovieCard {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  rating: number;
}

export interface PaginatedResult<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}

export interface Genre {
  id: number;
  name: string;
}

export interface CastMember {
  id: number;
  name: string;
  character: string | null;
  profilePath: string | null;
}

export interface MovieDetails {
  tmdbId: number;
  mediaType: 'movie';
  title: string;
  originalTitle: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  runtime: number | null;
  genres: Genre[];
  rating: number;
  voteCount: number;
  productionCountries: string[];
  cast: CastMember[];
  director: { id: number; name: string } | null;
  trailerUrl: string | null;
}

export interface PersonCreditItem extends MovieCard {
  /** Role played — set for acting credits only. */
  character: string | null;
  /** Crew role (e.g. "Director", "Writer") — set for crew credits only. */
  job: string | null;
}

export interface PersonCredits {
  acting: PersonCreditItem[];
  crew: PersonCreditItem[];
}

export interface PersonDetails {
  tmdbId: number;
  name: string;
  profilePath: string | null;
  biography: string | null;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  knownForDepartment: string | null;
  popularity: number;
  knownFor: MovieCard[];
  movieCredits: PersonCredits;
  tvCredits: PersonCredits;
}

export interface PersonCard {
  tmdbId: number;
  name: string;
  profilePath: string | null;
  knownForDepartment: string | null;
  knownFor: string[];
}

export interface TvDetails {
  tmdbId: number;
  mediaType: 'tv';
  title: string;
  originalTitle: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  firstAirDate: string | null;
  numberOfSeasons: number;
  numberOfEpisodes: number;
  genres: Genre[];
  rating: number;
  voteCount: number;
  cast: CastMember[];
  creators: { id: number; name: string }[];
  trailerUrl: string | null;
}
