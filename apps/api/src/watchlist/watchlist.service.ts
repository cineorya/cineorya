import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaType, Movie, WatchStatus } from '@prisma/client';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { PrismaService } from '../prisma/prisma.service';
import { TmdbService } from '../tmdb/tmdb.service';
import { UpdateWatchlistItemDto } from './dto/update-watchlist-item.dto';
import { UpsertWatchlistItemDto } from './dto/upsert-watchlist-item.dto';
import { WatchlistQueryDto } from './dto/watchlist-query.dto';
import { WatchlistItemResponse } from './types';

const WATCHLIST_PAGE_SIZE = 20;

@Injectable()
export class WatchlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly movieCatalog: MovieCatalogService,
    private readonly tmdb: TmdbService,
  ) {}

  async upsertItem(
    userId: string,
    dto: UpsertWatchlistItemDto,
  ): Promise<WatchlistItemResponse> {
    const movie = await this.movieCatalog.findOrCreateMovie(
      dto.tmdbId,
      dto.mediaType,
    );

    const progress = await this.resolveProgress(
      dto.mediaType,
      dto.tmdbId,
      dto.currentSeason,
      dto.currentEpisode,
    );

    const item = await this.prisma.watchlistItem.upsert({
      where: { userId_movieId: { userId, movieId: movie.id } },
      create: {
        userId,
        movieId: movie.id,
        status: dto.status,
        ...progress,
      },
      update: {
        status: dto.status,
        ...progress,
      },
    });

    return this.toResponse(item, movie);
  }

  async getWatchlist(
    userId: string,
    query: WatchlistQueryDto,
  ): Promise<{
    page: number;
    totalPages: number;
    totalResults: number;
    results: WatchlistItemResponse[];
  }> {
    const page = query.page ?? 1;
    const where = {
      userId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.mediaType ? { movie: { mediaType: query.mediaType } } : {}),
    };

    const skip = (page - 1) * WATCHLIST_PAGE_SIZE;
    const [items, totalResults] = await Promise.all([
      this.prisma.watchlistItem.findMany({
        where,
        include: { movie: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: WATCHLIST_PAGE_SIZE,
      }),
      this.prisma.watchlistItem.count({ where }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / WATCHLIST_PAGE_SIZE)),
      totalResults,
      results: items.map((item) => this.toResponse(item, item.movie)),
    };
  }

  async getItem(
    userId: string,
    tmdbId: number,
    mediaType: MediaType,
  ): Promise<WatchlistItemResponse | null> {
    const movie = await this.movieCatalog.findMovie(tmdbId, mediaType);
    if (!movie) {
      return null;
    }

    const item = await this.prisma.watchlistItem.findUnique({
      where: { userId_movieId: { userId, movieId: movie.id } },
    });
    if (!item) {
      return null;
    }

    return this.toResponse(item, movie);
  }

  async updateItem(
    userId: string,
    itemId: string,
    dto: UpdateWatchlistItemDto,
  ): Promise<WatchlistItemResponse> {
    const existing = await this.prisma.watchlistItem.findUnique({
      where: { id: itemId },
      include: { movie: true },
    });
    if (!existing) {
      throw new NotFoundException('Watchlist item not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException(
        'You can only edit your own watchlist items',
      );
    }

    let data: {
      status?: WatchStatus;
      currentSeason?: number | null;
      currentEpisode?: number | null;
    } = { status: dto.status };

    if (existing.movie.mediaType === MediaType.TV) {
      if (dto.currentSeason !== undefined || dto.currentEpisode !== undefined) {
        const season = dto.currentSeason ?? existing.currentSeason ?? undefined;
        if (season !== undefined) {
          await this.validateSeasonAndEpisode(
            existing.movie.tmdbId,
            season,
            dto.currentEpisode,
          );
        }
        data = {
          ...data,
          currentSeason: dto.currentSeason ?? existing.currentSeason,
          currentEpisode: dto.currentEpisode ?? existing.currentEpisode,
        };
      }
    } else if (dto.currentSeason !== undefined || dto.currentEpisode !== undefined) {
      // Season/episode progress is a TV-only concept — silently ignored for movies.
      data = { ...data, currentSeason: null, currentEpisode: null };
    }

    const updated = await this.prisma.watchlistItem.update({
      where: { id: itemId },
      data,
    });

    return this.toResponse(updated, existing.movie);
  }

  async deleteItem(userId: string, itemId: string): Promise<void> {
    const existing = await this.prisma.watchlistItem.findUnique({
      where: { id: itemId },
    });
    if (!existing) {
      throw new NotFoundException('Watchlist item not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException(
        'You can only delete your own watchlist items',
      );
    }

    await this.prisma.watchlistItem.delete({ where: { id: itemId } });
  }

  private async resolveProgress(
    mediaType: MediaType,
    tmdbId: number,
    currentSeason: number | undefined,
    currentEpisode: number | undefined,
  ): Promise<{ currentSeason: number | null; currentEpisode: number | null }> {
    if (mediaType !== MediaType.TV) {
      return { currentSeason: null, currentEpisode: null };
    }

    if (currentSeason !== undefined) {
      await this.validateSeasonAndEpisode(tmdbId, currentSeason, currentEpisode);
    }

    return {
      currentSeason: currentSeason ?? null,
      currentEpisode: currentEpisode ?? null,
    };
  }

  /**
   * Best-effort validation against TMDB: confirms the season exists and that
   * the episode number is within that season's episode count. Network/TMDB
   * failures here surface as the same errors TmdbService already throws
   * elsewhere (NotFoundException -> mapped to a clearer message below).
   */
  private async validateSeasonAndEpisode(
    tmdbId: number,
    season: number,
    episode: number | undefined,
  ): Promise<void> {
    let seasonDetails;
    try {
      seasonDetails = await this.tmdb.getTvSeasonDetails(tmdbId, season);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new BadRequestException(
          `Season ${season} does not exist for this show`,
        );
      }
      throw error;
    }

    if (episode !== undefined) {
      const episodeCount = seasonDetails.episodes.length;
      if (episode > episodeCount) {
        throw new BadRequestException(
          `Season ${season} only has ${episodeCount} episode(s)`,
        );
      }
    }
  }

  private toResponse(
    item: {
      id: string;
      status: WatchStatus;
      currentSeason: number | null;
      currentEpisode: number | null;
      createdAt: Date;
      updatedAt: Date;
    },
    movie: Movie,
  ): WatchlistItemResponse {
    return {
      id: item.id,
      tmdbId: movie.tmdbId,
      mediaType: movie.mediaType,
      title: movie.title,
      posterPath: movie.posterPath,
      releaseDate: movie.releaseDate,
      status: item.status,
      currentSeason: item.currentSeason,
      currentEpisode: item.currentEpisode,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}
