import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ActivityType, MediaType, Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { unlink } from 'fs/promises';
import { basename, join } from 'path';
import { ActivityService } from '../activity/activity.service';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { PrismaService } from '../prisma/prisma.service';
import { AVATAR_UPLOAD_DIR, AVATAR_URL_PREFIX } from './avatar-upload.config';
import { AddFavoriteDto } from './dto/add-favorite.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import {
  FavoriteMovieCard,
  MyProfileResponse,
  PublicProfileResponse,
  UserSearchResult,
} from './types';

const logger = new Logger('AvatarCleanup');

/** Deletes a previous avatar file from local disk, but only if it's one of
 * ours (matches our served /uploads/avatars/ prefix) — a user-supplied
 * external URL (or no avatar at all) is simply left alone. Failures here
 * are logged and swallowed: a stray file on disk is harmless, unlike a
 * failed profile update. */
async function deleteLocalAvatarFile(avatarUrl: string): Promise<void> {
  const index = avatarUrl.indexOf(AVATAR_URL_PREFIX);
  if (index === -1) {
    return;
  }
  const filename = basename(avatarUrl.slice(index + AVATAR_URL_PREFIX.length));
  try {
    await unlink(join(AVATAR_UPLOAD_DIR, filename));
  } catch (error) {
    logger.warn(`Failed to remove old avatar file "${filename}": ${(error as Error).message}`);
  }
}

const FAVORITES_PAGE_SIZE = 20;
const PROFILE_FAVORITES_PREVIEW = 12;
const RECENT_LIMIT = 5;
const USER_SEARCH_LIMIT = 20;
const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly movieCatalog: MovieCatalogService,
    private readonly activity: ActivityService,
  ) {}

  async searchUsers(
    currentUserId: string,
    query: string,
  ): Promise<UserSearchResult[]> {
    const users = await this.prisma.user.findMany({
      where: {
        username: { contains: query, mode: 'insensitive' },
        id: { not: currentUserId },
      },
      select: { username: true, avatarUrl: true, favoriteGenreIds: true },
      take: USER_SEARCH_LIMIT,
      orderBy: { username: 'asc' },
    });

    return users;
  }

  async getMyProfile(userId: string): Promise<MyProfileResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.toMyProfile(user);
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<MyProfileResponse> {
    if (dto.username) {
      const existing = await this.prisma.user.findUnique({
        where: { username: dto.username },
      });
      if (existing && existing.id !== userId) {
        throw new ConflictException('Username is already taken');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        username: dto.username,
        avatarUrl: dto.avatarUrl,
        favoriteGenreIds: dto.favoriteGenreIds,
      },
    });

    return this.toMyProfile(updated);
  }

  /** Sets the user's avatar to a locally-uploaded, server-served file URL
   * (see UsersController#uploadAvatar). Best-effort deletes the previous
   * avatar file if it was itself a local upload, so they don't pile up
   * forever — a mistake here only leaves one harmless orphaned file. */
  async updateAvatar(userId: string, avatarUrl: string): Promise<MyProfileResponse> {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });

    if (existing.avatarUrl) {
      await deleteLocalAvatarFile(existing.avatarUrl);
    }

    return this.toMyProfile(updated);
  }

  /** Requires the current password as confirmation — the same "prove it's
   * really you" bar as changing it. Every FK from User cascades cleanly
   * (ratings, watchlist, favorites, activities, notifications, friendships,
   * blocks, reports filed) except Notification.actorId, which SetNulls by
   * design, so this is a single plain delete. */
  async deleteOwnAccount(userId: string, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Incorrect password');
    }

    await this.prisma.user.delete({ where: { id: userId } });
  }

  async getPublicProfile(username: string): Promise<PublicProfileResponse> {
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [
      ratingsCount,
      ratingAverage,
      watchedCount,
      watchingCount,
      plannedCount,
      favoriteMoviesCount,
      favoriteMovies,
      recentRatings,
      recentlyWatched,
    ] = await Promise.all([
      this.prisma.rating.count({ where: { userId: user.id } }),
      this.prisma.rating.aggregate({
        where: { userId: user.id },
        _avg: { overall: true },
      }),
      this.prisma.watchlistItem.count({
        where: { userId: user.id, status: 'WATCHED' },
      }),
      this.prisma.watchlistItem.count({
        where: { userId: user.id, status: 'WATCHING' },
      }),
      this.prisma.watchlistItem.count({
        where: { userId: user.id, status: 'PLANNED' },
      }),
      this.prisma.favoriteMovie.count({ where: { userId: user.id } }),
      this.prisma.favoriteMovie.findMany({
        where: { userId: user.id },
        include: { movie: true },
        orderBy: { createdAt: 'desc' },
        take: PROFILE_FAVORITES_PREVIEW,
      }),
      this.prisma.rating.findMany({
        where: { userId: user.id },
        include: { movie: true },
        orderBy: { updatedAt: 'desc' },
        take: RECENT_LIMIT,
      }),
      this.prisma.watchlistItem.findMany({
        where: { userId: user.id, status: 'WATCHED' },
        include: { movie: true },
        orderBy: { updatedAt: 'desc' },
        take: RECENT_LIMIT,
      }),
    ]);

    return {
      user: {
        username: user.username,
        avatarUrl: user.avatarUrl,
        favoriteGenreIds: user.favoriteGenreIds,
        createdAt: user.createdAt,
      },
      stats: {
        ratingsCount,
        averageRating: round1(ratingAverage._avg.overall ?? 0),
        watchedCount,
        watchingCount,
        plannedCount,
        favoriteMoviesCount,
      },
      favoriteMovies: favoriteMovies.map((fav) => this.toFavoriteCard(fav.movie)),
      recentRatings: recentRatings.map((rating) => ({
        tmdbId: rating.movie.tmdbId,
        mediaType: rating.movie.mediaType,
        title: rating.movie.title,
        posterPath: rating.movie.posterPath,
        overall: rating.overall,
        review: rating.review,
        // Public profile must respect the author's spoiler flag the same way
        // the title page does — the client hides the text when this is set.
        containsSpoiler: rating.containsSpoiler,
        createdAt: rating.createdAt,
        updatedAt: rating.updatedAt,
      })),
      recentlyWatched: recentlyWatched.map((item) => ({
        tmdbId: item.movie.tmdbId,
        mediaType: item.movie.mediaType,
        title: item.movie.title,
        posterPath: item.movie.posterPath,
        updatedAt: item.updatedAt,
      })),
    };
  }

  async getFavorites(
    username: string,
    page: number,
  ): Promise<{
    page: number;
    totalPages: number;
    totalResults: number;
    results: FavoriteMovieCard[];
  }> {
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const skip = (page - 1) * FAVORITES_PAGE_SIZE;
    const [favorites, totalResults] = await Promise.all([
      this.prisma.favoriteMovie.findMany({
        where: { userId: user.id },
        include: { movie: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: FAVORITES_PAGE_SIZE,
      }),
      this.prisma.favoriteMovie.count({ where: { userId: user.id } }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / FAVORITES_PAGE_SIZE)),
      totalResults,
      results: favorites.map((fav) => this.toFavoriteCard(fav.movie)),
    };
  }

  async getMyFavorite(
    userId: string,
    tmdbId: number,
    mediaType: MediaType,
  ): Promise<FavoriteMovieCard | null> {
    const movie = await this.movieCatalog.findMovie(tmdbId, mediaType);
    if (!movie) {
      return null;
    }

    const existing = await this.prisma.favoriteMovie.findUnique({
      where: { userId_movieId: { userId, movieId: movie.id } },
    });
    if (!existing) {
      return null;
    }

    return this.toFavoriteCard(movie);
  }

  async addFavorite(
    userId: string,
    dto: AddFavoriteDto,
  ): Promise<FavoriteMovieCard> {
    const movie = await this.movieCatalog.findOrCreateMovie(
      dto.tmdbId,
      dto.mediaType,
    );

    const existing = await this.prisma.favoriteMovie.findUnique({
      where: { userId_movieId: { userId, movieId: movie.id } },
    });
    if (existing) {
      return this.toFavoriteCard(movie);
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.favoriteMovie.create({
          data: { userId, movieId: movie.id },
        });
        await this.activity.record(
          { userId, movieId: movie.id, type: ActivityType.FAVORITED_TITLE },
          tx,
        );
      });
    } catch (error) {
      // Two concurrent "add favorite" calls for a title the user never
      // favorited before can both pass the findUnique check above; whoever
      // loses the race just treats the winner's row as success.
      if (
        !(
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === UNIQUE_CONSTRAINT_VIOLATION
        )
      ) {
        throw error;
      }
    }

    return this.toFavoriteCard(movie);
  }

  async removeFavorite(
    userId: string,
    tmdbId: number,
    mediaType: MediaType,
  ): Promise<void> {
    const movie = await this.movieCatalog.findMovie(tmdbId, mediaType);
    if (!movie) {
      throw new NotFoundException('Favorite not found');
    }

    const existing = await this.prisma.favoriteMovie.findUnique({
      where: { userId_movieId: { userId, movieId: movie.id } },
    });
    if (!existing) {
      throw new NotFoundException('Favorite not found');
    }

    await this.prisma.favoriteMovie.delete({ where: { id: existing.id } });
  }

  private toFavoriteCard(movie: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    posterPath: string | null;
    releaseDate: Date | null;
  }): FavoriteMovieCard {
    return {
      tmdbId: movie.tmdbId,
      mediaType: movie.mediaType,
      title: movie.title,
      posterPath: movie.posterPath,
      releaseDate: movie.releaseDate,
    };
  }

  private toMyProfile(user: {
    id: string;
    email: string;
    username: string;
    avatarUrl: string | null;
    role: Role;
    favoriteGenreIds: number[];
    createdAt: Date;
  }): MyProfileResponse {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl,
      role: user.role,
      favoriteGenreIds: user.favoriteGenreIds,
      createdAt: user.createdAt,
    };
  }
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
