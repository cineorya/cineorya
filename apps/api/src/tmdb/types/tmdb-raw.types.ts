// Minimal shapes for the subset of the TMDB API response we actually read.
// These intentionally do not model every TMDB field.

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbMovieSummary {
  id: number;
  title: string;
  original_title?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
}

export interface TmdbTvSummary {
  id: number;
  name: string;
  original_name?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
}

export interface TmdbMultiSearchResult {
  id: number;
  media_type: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
}

export interface TmdbPaginatedResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character?: string;
  profile_path: string | null;
  order?: number;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  job?: string;
  department?: string;
}

export interface TmdbCredits {
  cast?: TmdbCastMember[];
  crew?: TmdbCrewMember[];
}

export interface TmdbVideo {
  key: string;
  site: string;
  type: string;
  official?: boolean;
}

export interface TmdbVideosResponse {
  results?: TmdbVideo[];
}

export interface TmdbProductionCountry {
  iso_3166_1: string;
  name: string;
}

export interface TmdbMovieDetails {
  id: number;
  title: string;
  original_title?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  runtime?: number | null;
  genres?: TmdbGenre[];
  vote_average?: number;
  vote_count?: number;
  production_countries?: TmdbProductionCountry[];
  credits?: TmdbCredits;
  videos?: TmdbVideosResponse;
}

export interface TmdbCreator {
  id: number;
  name: string;
}

export interface TmdbTvDetails {
  id: number;
  name: string;
  original_name?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date?: string;
  number_of_seasons?: number;
  number_of_episodes?: number;
  genres?: TmdbGenre[];
  vote_average?: number;
  vote_count?: number;
  created_by?: TmdbCreator[];
  credits?: TmdbCredits;
  videos?: TmdbVideosResponse;
}

export interface TmdbEpisode {
  episode_number: number;
}

export interface TmdbSeasonDetails {
  id: number;
  season_number: number;
  episodes: TmdbEpisode[];
}

export interface TmdbGenreListResponse {
  genres: TmdbGenre[];
}
