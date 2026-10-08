import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { DiscoverQueryDto } from './dto/discover-query.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { SearchQueryDto } from './dto/search-query.dto';
import { TrendingQueryDto } from './dto/trending-query.dto';
import {
  toMovieCard,
  toMovieDetails,
  toSearchResultCard,
  toTvCard,
  toTvDetails,
} from './mappers';
import { TmdbService } from './tmdb.service';
import { MovieCard, PaginatedResult } from './types/catalog.types';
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

@Controller()
export class TmdbController {
  constructor(private readonly tmdb: TmdbService) {}

  @Get('movies/popular')
  async getPopularMovies(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResult<MovieCard>> {
    const raw = await this.tmdb.getPopularMovies(query.page ?? 1);
    return toPaginatedResult(raw, raw.results.map(toMovieCard));
  }

  @Get('movies/trending')
  async getTrendingMovies(
    @Query() query: TrendingQueryDto,
  ): Promise<PaginatedResult<MovieCard>> {
    const raw = await this.tmdb.getTrendingMovies(
      query.window ?? 'day',
      query.page ?? 1,
    );
    return toPaginatedResult(raw, raw.results.map(toMovieCard));
  }

  @Get('movies/:tmdbId')
  async getMovieDetails(@Param('tmdbId', ParseIntPipe) tmdbId: number) {
    const raw = await this.tmdb.getMovieDetails(tmdbId);
    return toMovieDetails(raw);
  }

  @Get('tv/popular')
  async getPopularTv(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResult<MovieCard>> {
    const raw = await this.tmdb.getPopularTv(query.page ?? 1);
    return toPaginatedResult(raw, raw.results.map(toTvCard));
  }

  @Get('tv/:tmdbId')
  async getTvDetails(@Param('tmdbId', ParseIntPipe) tmdbId: number) {
    const raw = await this.tmdb.getTvDetails(tmdbId);
    return toTvDetails(raw);
  }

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

  @Get('genres')
  async getGenres() {
    const [movieGenres, tvGenres] = await Promise.all([
      this.tmdb.getMovieGenres(),
      this.tmdb.getTvGenres(),
    ]);
    return {
      movie: movieGenres.genres,
      tv: tvGenres.genres,
    };
  }
}
