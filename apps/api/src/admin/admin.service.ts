import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaType, Movie, Prisma, Role } from '@prisma/client';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { PrismaService } from '../prisma/prisma.service';
import { ListReportsQueryDto } from './dto/list-reports-query.dto';
import { ListReviewsQueryDto } from './dto/list-reviews-query.dto';
import { ListTitlesQueryDto } from './dto/list-titles-query.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateTitleDto } from './dto/update-title.dto';
import {
  AdminReportSummary,
  AdminReviewSummary,
  AdminStats,
  AdminTitleSummary,
  AdminUserDetail,
  AdminUserSummary,
  PaginatedAdminResult,
} from './types';

const ADMIN_PAGE_SIZE = 20;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const RECENT_RATINGS_LIMIT = 5;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly movieCatalog: MovieCatalogService,
  ) {}

  // -----------------------------------------------------------------
  // Dashboard stats — plain COUNT queries, no separate analytics store.
  // -----------------------------------------------------------------

  async getStats(): Promise<AdminStats> {
    const sevenDaysAgo = new Date(Date.now() - SEVEN_DAYS_MS);

    const [
      usersCount,
      moviesCount,
      tvShowsCount,
      ratingsCount,
      reviewsCount,
      watchlistItemsCount,
      friendshipsCount,
      newUsersLast7Days,
      ratingsLast7Days,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.movie.count({ where: { mediaType: MediaType.MOVIE } }),
      this.prisma.movie.count({ where: { mediaType: MediaType.TV } }),
      this.prisma.rating.count(),
      this.prisma.rating.count({ where: { review: { not: null } } }),
      this.prisma.watchlistItem.count(),
      this.prisma.friendship.count(),
      this.prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
      this.prisma.rating.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    ]);

    return {
      usersCount,
      moviesCount,
      tvShowsCount,
      ratingsCount,
      reviewsCount,
      watchlistItemsCount,
      friendshipsCount,
      newUsersLast7Days,
      ratingsLast7Days,
    };
  }

  // -----------------------------------------------------------------
  // User management
  // -----------------------------------------------------------------

  async listUsers(
    query: ListUsersQueryDto,
  ): Promise<PaginatedAdminResult<AdminUserSummary>> {
    const page = query.page ?? 1;
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.query
        ? {
            OR: [
              { username: { contains: query.query, mode: 'insensitive' } },
              { email: { contains: query.query, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * ADMIN_PAGE_SIZE;
    const [users, totalResults] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          username: true,
          email: true,
          avatarUrl: true,
          role: true,
          createdAt: true,
          _count: { select: { ratings: true, watchlistItems: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / ADMIN_PAGE_SIZE)),
      totalResults,
      results: users.map((user) => ({
        id: user.id,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatarUrl,
        role: user.role,
        createdAt: user.createdAt,
        ratingsCount: user._count.ratings,
        watchlistCount: user._count.watchlistItems,
      })),
    };
  }

  async getUserDetail(id: string): Promise<AdminUserDetail> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [ratingsCount, watchlistCount, favoritesCount, recentRatings] =
      await Promise.all([
        this.prisma.rating.count({ where: { userId: id } }),
        this.prisma.watchlistItem.count({ where: { userId: id } }),
        this.prisma.favoriteMovie.count({ where: { userId: id } }),
        this.prisma.rating.findMany({
          where: { userId: id },
          include: { movie: true },
          orderBy: { createdAt: 'desc' },
          take: RECENT_RATINGS_LIMIT,
        }),
      ]);

    return {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatarUrl,
        role: user.role,
        createdAt: user.createdAt,
      },
      stats: { ratingsCount, watchlistCount, favoritesCount },
      recentRatings: recentRatings.map((rating) => ({
        tmdbId: rating.movie.tmdbId,
        mediaType: rating.movie.mediaType,
        title: rating.movie.title,
        posterPath: rating.movie.posterPath,
        overall: rating.overall,
        review: rating.review,
        createdAt: rating.createdAt,
      })),
    };
  }

  async updateUserRole(
    adminUserId: string,
    targetUserId: string,
    role: Role,
  ): Promise<Omit<AdminUserSummary, 'ratingsCount' | 'watchlistCount'>> {
    // Simplest safe rule: an admin can never change their OWN role through
    // this endpoint, in either direction — this also trivially prevents the
    // "last admin demotes themselves and the system has no admin left"
    // scenario the brief warns about, without needing a separate count check.
    if (adminUserId === targetUserId) {
      throw new ForbiddenException('You cannot change your own role');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: { role },
    });

    return {
      id: updated.id,
      username: updated.username,
      email: updated.email,
      avatarUrl: updated.avatarUrl,
      role: updated.role,
      createdAt: updated.createdAt,
    };
  }

  async deleteUser(adminUserId: string, targetUserId: string): Promise<void> {
    if (adminUserId === targetUserId) {
      throw new ForbiddenException('You cannot delete your own account');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Every FK from this user cascades cleanly (ratings, watchlist items,
    // favorites, activities, notifications, friendships) except
    // Notification.actorId, which is SetNull by design — see schema.prisma.
    await this.prisma.user.delete({ where: { id: targetUserId } });
  }

  // -----------------------------------------------------------------
  // Review moderation — operates on Rating.review, never the Rating itself.
  // -----------------------------------------------------------------

  async listReviews(
    query: ListReviewsQueryDto,
  ): Promise<PaginatedAdminResult<AdminReviewSummary>> {
    const page = query.page ?? 1;
    const where: Prisma.RatingWhereInput = {
      review: { not: null },
      ...(query.query
        ? {
            OR: [
              { review: { contains: query.query, mode: 'insensitive' } },
              {
                user: {
                  username: { contains: query.query, mode: 'insensitive' },
                },
              },
              {
                movie: { title: { contains: query.query, mode: 'insensitive' } },
              },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * ADMIN_PAGE_SIZE;
    const [ratings, totalResults] = await Promise.all([
      this.prisma.rating.findMany({
        where,
        include: {
          user: { select: { username: true, avatarUrl: true } },
          movie: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.rating.count({ where }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / ADMIN_PAGE_SIZE)),
      totalResults,
      results: ratings.map((rating) => ({
        ratingId: rating.id,
        review: rating.review,
        overall: rating.overall,
        createdAt: rating.createdAt,
        user: {
          username: rating.user.username,
          avatarUrl: rating.user.avatarUrl,
        },
        title: {
          tmdbId: rating.movie.tmdbId,
          mediaType: rating.movie.mediaType,
          title: rating.movie.title,
          posterPath: rating.movie.posterPath,
        },
      })),
    };
  }

  /** Moderation only clears the text — the numeric multi-criteria rating
   * underneath it is never touched or deleted. */
  async deleteReview(ratingId: string): Promise<void> {
    const rating = await this.prisma.rating.findUnique({
      where: { id: ratingId },
    });
    if (!rating) {
      throw new NotFoundException('Rating not found');
    }
    if (rating.review === null) {
      return;
    }

    await this.prisma.rating.update({
      where: { id: ratingId },
      data: { review: null },
    });
  }

  // -----------------------------------------------------------------
  // Report moderation — user-filed reports against a review or an account;
  // resolving/dismissing never deletes anything by itself (an admin who
  // wants the review gone still uses deleteReview separately).
  // -----------------------------------------------------------------

  async listReports(
    query: ListReportsQueryDto,
  ): Promise<PaginatedAdminResult<AdminReportSummary>> {
    const page = query.page ?? 1;
    const where: Prisma.ReportWhereInput = {
      ...(query.status ? { status: query.status } : {}),
    };

    const skip = (page - 1) * ADMIN_PAGE_SIZE;
    const [reports, totalResults] = await Promise.all([
      this.prisma.report.findMany({
        where,
        include: {
          reporter: { select: { username: true } },
          reportedRating: {
            include: { user: { select: { username: true } } },
          },
          reportedUser: { select: { username: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.report.count({ where }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / ADMIN_PAGE_SIZE)),
      totalResults,
      results: reports.map((report) => ({
        id: report.id,
        targetType: report.targetType,
        reason: report.reason,
        details: report.details,
        status: report.status,
        createdAt: report.createdAt,
        reporter: { username: report.reporter.username },
        reportedReview: report.reportedRating
          ? {
              ratingId: report.reportedRating.id,
              review: report.reportedRating.review,
              author: report.reportedRating.user.username,
            }
          : null,
        reportedUser: report.reportedUser
          ? { username: report.reportedUser.username }
          : null,
      })),
    };
  }

  async resolveReport(
    reportId: string,
    status: 'RESOLVED' | 'DISMISSED',
  ): Promise<void> {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
    });
    if (!report) {
      throw new NotFoundException('Report not found');
    }

    await this.prisma.report.update({
      where: { id: reportId },
      data: { status },
    });
  }

  // -----------------------------------------------------------------
  // Title management — local Movie rows, TMDB stays the source of data.
  // -----------------------------------------------------------------

  async listTitles(
    query: ListTitlesQueryDto,
  ): Promise<PaginatedAdminResult<AdminTitleSummary>> {
    const page = query.page ?? 1;
    const where: Prisma.MovieWhereInput = {
      ...(query.mediaType ? { mediaType: query.mediaType } : {}),
      ...(query.query
        ? { title: { contains: query.query, mode: 'insensitive' } }
        : {}),
    };

    const skip = (page - 1) * ADMIN_PAGE_SIZE;
    const [movies, totalResults] = await Promise.all([
      this.prisma.movie.findMany({
        where,
        include: {
          _count: {
            select: { ratings: true, watchlistItems: true, favoritedBy: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.movie.count({ where }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / ADMIN_PAGE_SIZE)),
      totalResults,
      results: movies.map((movie) => ({
        id: movie.id,
        tmdbId: movie.tmdbId,
        mediaType: movie.mediaType,
        title: movie.title,
        posterPath: movie.posterPath,
        releaseDate: movie.releaseDate,
        voteAverage: movie.voteAverage,
        genreIds: movie.genreIds,
        createdAt: movie.createdAt,
        ratingsCount: movie._count.ratings,
        watchlistCount: movie._count.watchlistItems,
        favoritesCount: movie._count.favoritedBy,
      })),
    };
  }

  /** Delegates to the same MovieCatalogService every other feature uses —
   * "importing" a title is just the normal find-or-create-from-TMDB path,
   * triggered by an admin instead of a user's rate/watchlist action. */
  importTitle(tmdbId: number, mediaType: MediaType): Promise<Movie> {
    return this.movieCatalog.findOrCreateMovie(tmdbId, mediaType);
  }

  async updateTitle(id: string, dto: UpdateTitleDto): Promise<Movie> {
    const movie = await this.prisma.movie.findUnique({ where: { id } });
    if (!movie) {
      throw new NotFoundException('Title not found');
    }

    return this.prisma.movie.update({
      where: { id },
      data: {
        title: dto.title,
        originalTitle: dto.originalTitle,
        overview: dto.overview,
        posterPath: dto.posterPath,
        backdropPath: dto.backdropPath,
        releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : undefined,
      },
    });
  }
}
