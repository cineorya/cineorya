import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  TmdbGenreListResponse,
  TmdbMovieDetails,
  TmdbMovieSummary,
  TmdbMultiSearchResult,
  TmdbPaginatedResponse,
  TmdbPersonDetails,
  TmdbPersonSearchResult,
  TmdbSeasonDetails,
  TmdbTvDetails,
  TmdbTvSummary,
} from './types/tmdb-raw.types';

@Injectable()
export class TmdbService {
  private readonly logger = new Logger(TmdbService.name);
  private readonly baseUrl: string;
  private readonly apiToken?: string;

  constructor(private readonly configService: ConfigService) {
    this.baseUrl =
      this.configService.get<string>('TMDB_API_BASE_URL') ??
      'https://api.themoviedb.org/3';
    this.apiToken = this.configService.get<string>('TMDB_API_TOKEN');

    if (!this.apiToken) {
      this.logger.warn(
        'TMDB_API_TOKEN is not set. TMDB endpoints will fail until it is configured in .env.',
      );
    }
  }

  getPopularMovies(page: number) {
    return this.request<TmdbPaginatedResponse<TmdbMovieSummary>>(
      '/movie/popular',
      { page },
    );
  }

  getPopularTv(page: number) {
    return this.request<TmdbPaginatedResponse<TmdbTvSummary>>('/tv/popular', {
      page,
    });
  }

  getTrendingMovies(window: 'day' | 'week', page: number) {
    return this.request<TmdbPaginatedResponse<TmdbMovieSummary>>(
      `/trending/movie/${window}`,
      { page },
    );
  }

  searchMulti(query: string, page: number) {
    return this.request<TmdbPaginatedResponse<TmdbMultiSearchResult>>(
      '/search/multi',
      { query, page },
    );
  }

  searchPeople(query: string, page: number) {
    return this.request<TmdbPaginatedResponse<TmdbPersonSearchResult>>(
      '/search/person',
      { query, page },
    );
  }

  discoverMovies(params: {
    page: number;
    genre?: number;
    year?: number;
    rating?: number;
  }) {
    return this.request<TmdbPaginatedResponse<TmdbMovieSummary>>(
      '/discover/movie',
      {
        page: params.page,
        with_genres: params.genre,
        primary_release_year: params.year,
        'vote_average.gte': params.rating,
      },
    );
  }

  discoverTv(params: {
    page: number;
    genre?: number;
    year?: number;
    rating?: number;
  }) {
    return this.request<TmdbPaginatedResponse<TmdbTvSummary>>(
      '/discover/tv',
      {
        page: params.page,
        with_genres: params.genre,
        first_air_date_year: params.year,
        'vote_average.gte': params.rating,
      },
    );
  }

  getMovieDetails(tmdbId: number) {
    return this.request<TmdbMovieDetails>(`/movie/${tmdbId}`, {
      append_to_response: 'credits,videos',
    });
  }

  getTvDetails(tmdbId: number) {
    return this.request<TmdbTvDetails>(`/tv/${tmdbId}`, {
      append_to_response: 'credits,videos',
    });
  }

  getPersonDetails(tmdbId: number) {
    return this.request<TmdbPersonDetails>(`/person/${tmdbId}`, {
      append_to_response: 'movie_credits,tv_credits',
    });
  }

  getTvSeasonDetails(tmdbId: number, seasonNumber: number) {
    return this.request<TmdbSeasonDetails>(
      `/tv/${tmdbId}/season/${seasonNumber}`,
    );
  }

  getMovieGenres() {
    return this.request<TmdbGenreListResponse>('/genre/movie/list');
  }

  getTvGenres() {
    return this.request<TmdbGenreListResponse>('/genre/tv/list');
  }

  private async request<T>(
    path: string,
    params: Record<string, string | number | undefined> = {},
  ): Promise<T> {
    if (!this.apiToken) {
      throw new ServiceUnavailableException(
        'TMDB API token is not configured on the server',
      );
    }

    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${this.apiToken}`,
          Accept: 'application/json',
        },
      });
    } catch (error) {
      this.logger.error(`Failed to reach TMDB: ${(error as Error).message}`);
      throw new BadGatewayException('Failed to reach TMDB API');
    }

    if (response.status === 404) {
      throw new NotFoundException('Not found on TMDB');
    }

    if (!response.ok) {
      this.logger.error(`TMDB request failed: ${response.status} ${path}`);
      throw new BadGatewayException('TMDB API request failed');
    }

    return (await response.json()) as T;
  }
}
