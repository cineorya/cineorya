import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ActivityType, MediaType, Movie, Prisma } from '@prisma/client';
import { ActivityService } from '../activity/activity.service';
import { FriendsService } from '../friends/friends.service';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateRatingDto } from './dto/update-rating.dto';
import { UpsertRatingDto } from './dto/upsert-rating.dto';
import { PublicRatingResponse, RatingResponse, RatingSummary } from './types';

const RATINGS_PAGE_SIZE = 20;
const CRITERIA_KEYS = ['plot', 'acting', 'visuals', 'music', 'overall'] as const;
const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

@Injectable()
export class RatingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly movieCatalog: MovieCatalogService,
    private readonly activity: ActivityService,
    private readonly friends: FriendsService,
    private readonly notifications: NotificationsService,
  ) {}

  async upsertRating(
    userId: string,
    dto: UpsertRatingDto,
  ): Promise<RatingResponse> {
    const movie = await this.movieCatalog.findOrCreateMovie(
      dto.tmdbId,
      dto.mediaType,
    );

    const data = {
      plot: dto.plot,
      acting: dto.acting,
      visuals: dto.visuals,
      music: dto.music,
      overall: dto.overall,
      review: dto.review ?? null,
      containsSpoiler: dto.containsSpoiler ?? false,
    };

    const existing = await this.prisma.rating.findUnique({
      where: { userId_movieId: { userId, movieId: movie.id } },
    });

    // Only a brand-new rating is a feed-worthy activity — editing an
    // existing one must not spam the feed.
    if (existing) {
      const updated = await this.prisma.rating.update({
        where: { id: existing.id },
        data,
      });
      return this.toRatingResponse(updated, movie);
    }

    // Read-only and friend lists rarely change mid-request, so this is
    // fetched before the transaction rather than inside it.
    const friendIds = await this.friends.getAcceptedFriendIds(userId);

    let rating;
    try {
      rating = await this.prisma.$transaction(async (tx) => {
        const created = await tx.rating.create({
          data: { userId, movieId: movie.id, ...data },
        });
        await this.activity.record(
          {
            userId,
            movieId: movie.id,
            type: ActivityType.RATED_TITLE,
            ratingValue: dto.overall,
          },
          tx,
        );
        await this.notifications.notifyFriendsOfRating(
          friendIds,
          userId,
          movie.id,
          dto.overall,
          tx,
        );
        return created;
      });
    } catch (error) {
      // Two concurrent "first rating" calls for the same movie can both
      // pass the findUnique check above; whoever loses the race just
      // updates the winner's row instead (no duplicate activity).
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_CONSTRAINT_VIOLATION
      ) {
        rating = await this.prisma.rating.update({
          where: { userId_movieId: { userId, movieId: movie.id } },
          data,
        });
      } else {
        throw error;
      }
    }

    return this.toRatingResponse(rating, movie);
  }

  async getMyRatings(userId: string): Promise<RatingResponse[]> {
    const ratings = await this.prisma.rating.findMany({
      where: { userId },
      include: { movie: true },
      orderBy: { createdAt: 'desc' },
    });

    return ratings.map((rating) => this.toRatingResponse(rating, rating.movie));
  }

  async getMyRatingForMovie(
    userId: string,
    tmdbId: number,
    mediaType: MediaType,
  ): Promise<RatingResponse | null> {
    const movie = await this.movieCatalog.findMovie(tmdbId, mediaType);
    if (!movie) {
      return null;
    }

    const rating = await this.prisma.rating.findUnique({
      where: { userId_movieId: { userId, movieId: movie.id } },
    });
    if (!rating) {
      return null;
    }

    return this.toRatingResponse(rating, movie);
  }

  async updateRating(
    userId: string,
    ratingId: string,
    dto: UpdateRatingDto,
  ): Promise<RatingResponse> {
    const existing = await this.prisma.rating.findUnique({
      where: { id: ratingId },
      include: { movie: true },
    });
    if (!existing) {
      throw new NotFoundException('Rating not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You can only edit your own ratings');
    }

    const updated = await this.prisma.rating.update({
      where: { id: ratingId },
      data: {
        plot: dto.plot,
        acting: dto.acting,
        visuals: dto.visuals,
        music: dto.music,
        overall: dto.overall,
        review: dto.review,
        containsSpoiler: dto.containsSpoiler,
      },
    });

    return this.toRatingResponse(updated, existing.movie);
  }

  async deleteRating(userId: string, ratingId: string): Promise<void> {
    const existing = await this.prisma.rating.findUnique({
      where: { id: ratingId },
    });
    if (!existing) {
      throw new NotFoundException('Rating not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You can only delete your own ratings');
    }

    await this.prisma.rating.delete({ where: { id: ratingId } });
  }

  async getPublicRatings(
    tmdbId: number,
    mediaType: MediaType,
    page: number,
  ): Promise<{
    page: number;
    totalPages: number;
    totalResults: number;
    results: PublicRatingResponse[];
  }> {
    const movie = await this.movieCatalog.findMovie(tmdbId, mediaType);
    if (!movie) {
      return { page: 1, totalPages: 0, totalResults: 0, results: [] };
    }

    const skip = (page - 1) * RATINGS_PAGE_SIZE;
    const [ratings, totalResults] = await Promise.all([
      this.prisma.rating.findMany({
        where: { movieId: movie.id },
        include: { user: { select: { username: true, avatarUrl: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: RATINGS_PAGE_SIZE,
      }),
      this.prisma.rating.count({ where: { movieId: movie.id } }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / RATINGS_PAGE_SIZE)),
      totalResults,
      results: ratings.map((rating) => ({
        id: rating.id,
        username: rating.user.username,
        avatarUrl: rating.user.avatarUrl,
        plot: rating.plot,
        acting: rating.acting,
        visuals: rating.visuals,
        music: rating.music,
        overall: rating.overall,
        review: rating.review,
        containsSpoiler: rating.containsSpoiler,
        createdAt: rating.createdAt,
      })),
    };
  }

  async getRatingSummary(
    tmdbId: number,
    mediaType: MediaType,
  ): Promise<RatingSummary> {
    const movie = await this.movieCatalog.findMovie(tmdbId, mediaType);
    const empty: RatingSummary = {
      average: 0,
      count: 0,
      criteria: { plot: 0, acting: 0, visuals: 0, music: 0, overall: 0 },
    };
    if (!movie) {
      return empty;
    }

    const aggregate = await this.prisma.rating.aggregate({
      where: { movieId: movie.id },
      _avg: {
        plot: true,
        acting: true,
        visuals: true,
        music: true,
        overall: true,
      },
      _count: true,
    });

    const count = aggregate._count;
    if (count === 0) {
      return empty;
    }

    const criteria = {
      plot: round1(aggregate._avg.plot ?? 0),
      acting: round1(aggregate._avg.acting ?? 0),
      visuals: round1(aggregate._avg.visuals ?? 0),
      music: round1(aggregate._avg.music ?? 0),
      overall: round1(aggregate._avg.overall ?? 0),
    };

    const average = round1(
      CRITERIA_KEYS.reduce((sum, key) => sum + criteria[key], 0) /
        CRITERIA_KEYS.length,
    );

    return { average, count, criteria };
  }

  private toRatingResponse(
    rating: {
      id: string;
      plot: number;
      acting: number;
      visuals: number;
      music: number;
      overall: number;
      review: string | null;
      containsSpoiler: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    movie: Movie,
  ): RatingResponse {
    return {
      id: rating.id,
      tmdbId: movie.tmdbId,
      mediaType: movie.mediaType,
      movieTitle: movie.title,
      posterPath: movie.posterPath,
      plot: rating.plot,
      acting: rating.acting,
      visuals: rating.visuals,
      music: rating.music,
      overall: rating.overall,
      review: rating.review,
      containsSpoiler: rating.containsSpoiler,
      createdAt: rating.createdAt,
      updatedAt: rating.updatedAt,
    };
  }
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
