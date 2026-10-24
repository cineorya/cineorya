import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CacheService } from '../cache/cache.service';
import { DiscoverQueryDto } from './dto/discover-query.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { SearchQueryDto } from './dto/search-query.dto';
import { TrendingQueryDto } from './dto/trending-query.dto';
import {
  toMovieCard,
  toMovieDetails,
  toPersonDetails,
  toPersonSearchCard,
  toSearchResultCard,
  toTvCard,
  toTvDetails,
} from './mappers';
import { TmdbService } from './tmdb.service';
import { MovieCard, PaginatedResult, PersonCard } from './types/catalog.types';
import { TmdbPaginatedResponse } from './types/tmdb-raw.types';

function toPaginatedResult<T>(
  raw: TmdbPaginatedResponse<unknown>,
  results: T[],
): PaginatedResult<T> {
  return {
    page: raw.page,
    totalPages: raw.total_pages,
    totalResults: raw.total_results,
    results,
  };
}

// TTLs, in seconds. Public, rarely-changing TMDB catalog data only — see
// CacheService for the cache-aside mechanics and Redis-down fallback.
const TTL = {
  POPULAR: 60 * 30, // 30 minutes
  TRENDING: 60 * 15, // 15 minutes
  GENRES: 60 * 60 * 24, // 24 hours
  DETAILS: 60 * 60, // 1 hour
  PERSON: 60 * 60, // 1 hour
};

@Controller()
export class TmdbController {
  constructor(
    private readonly tmdb: TmdbService,
    private readonly cache: CacheService,
  ) {}

  @ApiTags('Movies / TV')
  @Get('movies/popular')
  async getPopularMovies(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResult<MovieCard>> {
    const page = query.page ?? 1;
    return this.cache.getOrSet(
      `tmdb:movies:popular:${page}`,
      TTL.POPULAR,
      async () => {
        const raw = await this.tmdb.getPopularMovies(page);
        return toPaginatedResult(raw, raw.results.map(toMovieCard));
      },
    );
  }

  @ApiTags('Movies / TV')
  @Get('movies/trending')
  async getTrendingMovies(
    @Query() query: TrendingQueryDto,
  ): Promise<PaginatedResult<MovieCard>> {
    const window = query.window ?? 'day';
    const page = query.page ?? 1;
    return this.cache.getOrSet(
      `tmdb:trending:movies:${window}:${page}`,
      TTL.TRENDING,
      async () => {
        const raw = await this.tmdb.getTrendingMovies(window, page);
        return toPaginatedResult(raw, raw.results.map(toMovieCard));
      },
    );
  }

  @ApiTags('Movies / TV')
  @Get('movies/:tmdbId')
  async getMovieDetails(@Param('tmdbId', ParseIntPipe) tmdbId: number) {
    return this.cache.getOrSet(
      `tmdb:movie:${tmdbId}`,
      TTL.DETAILS,
      async () => {
        const raw = await this.tmdb.getMovieDetails(tmdbId);
        return toMovieDetails(raw);
      },
    );
  }

  @ApiTags('Movies / TV')
  @Get('tv/popular')
  async getPopularTv(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResult<MovieCard>> {
    const page = query.page ?? 1;
    return this.cache.getOrSet(
      `tmdb:tv:popular:${page}`,
      TTL.POPULAR,
      async () => {
        const raw = await this.tmdb.getPopularTv(page);
        return toPaginatedResult(raw, raw.results.map(toTvCard));
      },
    );
  }

  @ApiTags('Movies / TV')
  @Get('tv/:tmdbId')
  async getTvDetails(@Param('tmdbId', ParseIntPipe) tmdbId: number) {
    return this.cache.getOrSet(`tmdb:tv:${tmdbId}`, TTL.DETAILS, async () => {
      const raw = await this.tmdb.getTvDetails(tmdbId);
      return toTvDetails(raw);
    });
  }

  @ApiTags('Movies / TV')
  @Get('search')
  async search(
    @Query() query: SearchQueryDto,
  ): Promise<PaginatedResult<MovieCard>> {
    const raw = await this.tmdb.searchMulti(query.query, query.page ?? 1);
    const results = raw.results
      .map(toSearchResultCard)
      .filter((card): card is MovieCard => card !== null);
    return toPaginatedResult(raw, results);
  }

  @ApiTags('People')
  @Get('search/people')
  async searchPeople(
    @Query() query: SearchQueryDto,
  ): Promise<PaginatedResult<PersonCard>> {
    const raw = await this.tmdb.searchPeople(query.query, query.page ?? 1);
    return toPaginatedResult(raw, raw.results.map(toPersonSearchCard));
  }

  @ApiTags('People')
  @Get('people/:tmdbId')
  async getPersonDetails(@Param('tmdbId', ParseIntPipe) tmdbId: number) {
    return this.cache.getOrSet(
      `tmdb:person:${tmdbId}`,
      TTL.PERSON,
      async () => {
        const raw = await this.tmdb.getPersonDetails(tmdbId);
        return toPersonDetails(raw);
      },
    );
  }

  @ApiTags('Movies / TV')
  @Get('discover')
  async discover(
    @Query() query: DiscoverQueryDto,
  ): Promise<PaginatedResult<MovieCard>> {
    const page = query.page ?? 1;
    const filters = {
      page,
      genre: query.genre,
      year: query.year,
      rating: query.rating,
    };

    if (query.mediaType === 'tv') {
      const raw = await this.tmdb.discoverTv(filters);
      return toPaginatedResult(raw, raw.results.map(toTvCard));
    }

    const raw = await this.tmdb.discoverMovies(filters);
    return toPaginatedResult(raw, raw.results.map(toMovieCard));
  }

  @ApiTags('Movies / TV')
  @Get('genres')
  async getGenres() {
    return this.cache.getOrSet('tmdb:genres', TTL.GENRES, async () => {
      const [movieGenres, tvGenres] = await Promise.all([
        this.tmdb.getMovieGenres(),
        this.tmdb.getTvGenres(),
      ]);
      return {
        movie: movieGenres.genres,
        tv: tvGenres.genres,
      };
    });
  }
}
