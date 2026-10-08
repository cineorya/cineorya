import {
  GenreList,
  MovieDetails,
  PaginatedResult,
  MovieCard,
  TvDetails,
} from '@/types/catalog';
import {
  PublicRating,
  Rating,
  RatingInput,
  RatingSummary,
  RatingUpdateInput,
} from '@/types/ratings';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { accessToken?: string } = {},
): Promise<T> {
  const { accessToken, headers, ...rest } = options;

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    throw new ApiError(
      `Request to ${path} failed with status ${response.status}`,
      response.status,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function buildQuery(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const api = {
  getPopularMovies: (page = 1) =>
    apiFetch<PaginatedResult<MovieCard>>(
      `/movies/popular${buildQuery({ page })}`,
    ),

  getPopularTv: (page = 1) =>
    apiFetch<PaginatedResult<MovieCard>>(`/tv/popular${buildQuery({ page })}`),

  getTrendingMovies: (window: 'day' | 'week' = 'day', page = 1) =>
    apiFetch<PaginatedResult<MovieCard>>(
      `/movies/trending${buildQuery({ window, page })}`,
    ),

  search: (query: string, page = 1) =>
    apiFetch<PaginatedResult<MovieCard>>(
      `/search${buildQuery({ query, page })}`,
    ),

  discover: (params: {
    mediaType?: 'movie' | 'tv';
    genre?: number;
    year?: number;
    rating?: number;
    page?: number;
  }) =>
    apiFetch<PaginatedResult<MovieCard>>(`/discover${buildQuery(params)}`),

  getMovieDetails: (tmdbId: number | string) =>
    apiFetch<MovieDetails>(`/movies/${tmdbId}`),

  getTvDetails: (tmdbId: number | string) =>
    apiFetch<TvDetails>(`/tv/${tmdbId}`),

  getGenres: () => apiFetch<GenreList>('/genres'),

  // Ratings & reviews
  getRatingSummary: (mediaType: 'movie' | 'tv', tmdbId: number | string) =>
    apiFetch<RatingSummary>(`/${mediaType === 'movie' ? 'movies' : 'tv'}/${tmdbId}/rating-summary`),

  getPublicRatings: (
    mediaType: 'movie' | 'tv',
    tmdbId: number | string,
    page = 1,
  ) =>
    apiFetch<PaginatedResult<PublicRating>>(
      `/${mediaType === 'movie' ? 'movies' : 'tv'}/${tmdbId}/ratings${buildQuery({ page })}`,
    ),

  getMyRating: (tmdbId: number | string, accessToken: string) =>
    apiFetch<{ rating: Rating | null }>(`/ratings/me/${tmdbId}`, {
      accessToken,
    }),

  rate: (input: RatingInput, accessToken: string) =>
    apiFetch<Rating>('/ratings', {
      method: 'POST',
      body: JSON.stringify(input),
      accessToken,
    }),

  updateRating: (
    id: string,
    input: RatingUpdateInput,
    accessToken: string,
  ) =>
    apiFetch<Rating>(`/ratings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
      accessToken,
    }),

  deleteRating: (id: string, accessToken: string) =>
    apiFetch<void>(`/ratings/${id}`, {
      method: 'DELETE',
      accessToken,
    }),
};
