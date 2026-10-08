import { Injectable } from '@nestjs/common';
import { MediaType, Movie, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toMovieDetails, toTvDetails } from '../tmdb/mappers';
import { TmdbService } from '../tmdb/tmdb.service';

const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

/**
 * Local Postgres catalog is populated lazily: a Movie row only gets created
 * the first time a user interacts with that TMDB title (rating it, adding
 * it to a watchlist, ...), never through a bulk import. `tmdbId` alone is
 * not a safe identifier — a movie and a TV show can share the same numeric
 * TMDB id — so every lookup/creation here is always keyed by the compound
 * (tmdbId, mediaType) pair.
 */
@Injectable()
export class MovieCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tmdb: TmdbService,
  ) {}

  async findOrCreateMovie(
    tmdbId: number,
    mediaType: MediaType,
  ): Promise<Movie> {
    const existing = await this.findMovie(tmdbId, mediaType);
    if (existing) {
      return existing;
    }

    const data =
      mediaType === MediaType.TV
        ? await this.buildTvData(tmdbId)
        : await this.buildMovieData(tmdbId);

    try {
      return await this.prisma.movie.create({ data });
    } catch (error) {
      // Two requests racing to rate/watchlist the same never-seen-before
      // title can both lose the findUnique check above and then collide on
      // create. Whoever loses the race just reads back the winner's row.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_CONSTRAINT_VIOLATION
      ) {
        const winner = await this.findMovie(tmdbId, mediaType);
        if (winner) {
          return winner;
        }
      }
      throw error;
    }
  }

  findMovie(tmdbId: number, mediaType: MediaType): Promise<Movie | null> {
    return this.prisma.movie.findUnique({
      where: { tmdbId_mediaType: { tmdbId, mediaType } },
    });
  }

  private async buildTvData(
    tmdbId: number,
  ): Promise<Prisma.MovieCreateInput> {
    const raw = await this.tmdb.getTvDetails(tmdbId);
    const details = toTvDetails(raw);
    return {
      tmdbId: details.tmdbId,
      title: details.title,
      originalTitle: details.originalTitle,
      overview: details.overview,
      posterPath: details.posterPath,
      backdropPath: details.backdropPath,
      releaseDate: details.firstAirDate ? new Date(details.firstAirDate) : null,
      mediaType: MediaType.TV,
      genreIds: details.genres.map((genre) => genre.id),
      voteAverage: details.rating,
    };
  }

  private async buildMovieData(
    tmdbId: number,
  ): Promise<Prisma.MovieCreateInput> {
    const raw = await this.tmdb.getMovieDetails(tmdbId);
    const details = toMovieDetails(raw);
    return {
      tmdbId: details.tmdbId,
      title: details.title,
      originalTitle: details.originalTitle,
      overview: details.overview,
      posterPath: details.posterPath,
      backdropPath: details.backdropPath,
      releaseDate: details.releaseDate ? new Date(details.releaseDate) : null,
      mediaType: MediaType.MOVIE,
      genreIds: details.genres.map((genre) => genre.id),
      voteAverage: details.rating,
    };
  }
}
