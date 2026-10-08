import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ActivityType, MediaType, Movie, Prisma, WatchStatus } from '@prisma/client';
import { ActivityService } from '../activity/activity.service';
import { FriendsService } from '../friends/friends.service';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { TmdbService } from '../tmdb/tmdb.service';
import { UpdateWatchlistItemDto } from './dto/update-watchlist-item.dto';
import { UpsertWatchlistItemDto } from './dto/upsert-watchlist-item.dto';
import { WatchlistQueryDto } from './dto/watchlist-query.dto';
import { WatchlistItemResponse } from './types';

const WATCHLIST_PAGE_SIZE = 20;
const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

const STATUS_ACTIVITY_TYPE: Record<WatchStatus, ActivityType> = {
  [WatchStatus.PLANNED]: ActivityType.ADDED_TO_WATCHLIST,
  [WatchStatus.WATCHING]: ActivityType.STARTED_WATCHING,
  [WatchStatus.WATCHED]: ActivityType.WATCHED_TITLE,
};

@Injectable()
export class WatchlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly movieCatalog: MovieCatalogService,
    private readonly tmdb: TmdbService,
    private readonly activity: ActivityService,
    private readonly friends: FriendsService,
    private readonly notifications: NotificationsService,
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

    const existing = await this.prisma.watchlistItem.findUnique({
      where: { userId_movieId: { userId, movieId: movie.id } },
    });

    // Only log an activity when the status actually changes — creating the
    // item for the first time, or moving it to a new status. Re-saving the
    // same status again must not spam the feed.
    if (existing) {
      const statusChanged = existing.status !== dto.status;
      const updated = statusChanged
        ? await this.prisma.$transaction(async (tx) => {
            const item = await tx.watchlistItem.update({
              where: { id: existing.id },
              data: { status: dto.status, ...progress },
            });
            await this.activity.record(
              {
                userId,
                movieId: movie.id,
                type: STATUS_ACTIVITY_TYPE[dto.status],
              },
              tx,
            );
            if (dto.status === WatchStatus.WATCHED) {
              const friendIds = await this.friends.getAcceptedFriendIds(userId);
              await this.notifications.notifyFriendsOfWatched(
                friendIds,
                userId,
                movie.id,
                tx,
              );
            }
            return item;
          })
        : await this.prisma.watchlistItem.update({
            where: { id: existing.id },
            data: { status: dto.status, ...progress },
          });

      return this.toResponse(updated, movie);
    }

    let item;
    try {
      item = await this.prisma.$transaction(async (tx) => {
        const created = await tx.watchlistItem.create({
          data: { userId, movieId: movie.id, status: dto.status, ...progress },
        });
        await this.activity.record(
          {
            userId,
            movieId: movie.id,
            type: STATUS_ACTIVITY_TYPE[dto.status],
          },
          tx,
        );
        if (dto.status === WatchStatus.WATCHED) {
          const friendIds = await this.friends.getAcceptedFriendIds(userId);
          await this.notifications.notifyFriendsOfWatched(
            friendIds,
            userId,
            movie.id,
            tx,
          );
        }
        return created;
      });
    } catch (error) {
      // Two concurrent "first add" calls for the same movie can both pass
      // the findUnique check above; whoever loses the race just updates the
      // winner's row instead (no duplicate activity).
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_CONSTRAINT_VIOLATION
      ) {
        item = await this.prisma.watchlistItem.update({
          where: { userId_movieId: { userId, movieId: movie.id } },
          data: { status: dto.status, ...progress },
        });
      } else {
        throw error;
      }
    }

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

    const statusChanged =
      data.status !== undefined && data.status !== existing.status;

    const updated = statusChanged
      ? await this.prisma.$transaction(async (tx) => {
          const item = await tx.watchlistItem.update({
            where: { id: itemId },
            data,
          });
          await this.activity.record(
            {
              userId,
              movieId: existing.movieId,
              type: STATUS_ACTIVITY_TYPE[data.status!],
            },
            tx,
          );
          if (data.status === WatchStatus.WATCHED) {
            const friendIds = await this.friends.getAcceptedFriendIds(userId);
            await this.notifications.notifyFriendsOfWatched(
              friendIds,
              userId,
              existing.movieId,
              tx,
            );
          }
          return item;
        })
      : await this.prisma.watchlistItem.update({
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
