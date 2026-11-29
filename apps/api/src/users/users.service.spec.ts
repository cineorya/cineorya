import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ActivityType, MediaType, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { ActivityService } from '../activity/activity.service';
import { UsersService } from './users.service';

const unlinkMock = jest.fn().mockResolvedValue(undefined);
jest.mock('fs/promises', () => ({
  unlink: (...args: unknown[]) => unlinkMock(...args),
}));

const buildUser = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'user-1',
  email: 'jane@example.com',
  username: 'jane',
  passwordHash: 'hashed',
  refreshTokenHash: null,
  avatarUrl: null,
  role: Role.USER,
  favoriteGenreIds: [],
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const buildMovie = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'movie-1',
  tmdbId: 157336,
  title: 'Interstellar',
  originalTitle: 'Interstellar',
  overview: 'A space odyssey',
  posterPath: 'https://image.tmdb.org/t/p/w500/poster.jpg',
  backdropPath: 'https://image.tmdb.org/t/p/w1280/backdrop.jpg',
  releaseDate: new Date('2014-11-05'),
  mediaType: MediaType.MOVIE,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: { findUnique: jest.Mock; update: jest.Mock; findMany: jest.Mock };
    rating: { count: jest.Mock; aggregate: jest.Mock; findMany: jest.Mock };
    watchlistItem: { count: jest.Mock; findMany: jest.Mock };
    favoriteMovie: {
      count: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      delete: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let movieCatalog: { findOrCreateMovie: jest.Mock; findMovie: jest.Mock };
  let activity: { record: jest.Mock };

  beforeEach(async () => {
    unlinkMock.mockClear();
    prisma = {
      user: { findUnique: jest.fn(), update: jest.fn(), findMany: jest.fn() },
      rating: { count: jest.fn(), aggregate: jest.fn(), findMany: jest.fn() },
      watchlistItem: { count: jest.fn(), findMany: jest.fn() },
      favoriteMovie: {
        count: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    movieCatalog = { findOrCreateMovie: jest.fn(), findMovie: jest.fn() };
    activity = { record: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prisma },
        { provide: MovieCatalogService, useValue: movieCatalog },
        { provide: ActivityService, useValue: activity },
      ],
    }).compile();

    service = module.get(UsersService);
  });

  describe('searchUsers', () => {
    it('excludes the current user from the results', async () => {
      prisma.user.findMany.mockResolvedValue([]);

      await service.searchUsers('user-1', 'jan');

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: { not: 'user-1' } }),
        }),
      );
    });

    it('never returns email or password fields', async () => {
      prisma.user.findMany.mockResolvedValue([
        { username: 'jane', avatarUrl: null, favoriteGenreIds: [878] },
      ]);

      const result = await service.searchUsers('user-1', 'jan');

      expect(result[0]).not.toHaveProperty('email');
      expect(result[0]).not.toHaveProperty('passwordHash');
      expect(result[0]).not.toHaveProperty('refreshTokenHash');
      expect(result[0]).toEqual({
        username: 'jane',
        avatarUrl: null,
        favoriteGenreIds: [878],
      });
    });
  });

  describe('getMyProfile', () => {
    it('returns the profile without passwordHash/refreshTokenHash', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ passwordHash: 'secret', refreshTokenHash: 'secret2' }),
      );

      const result = await service.getMyProfile('user-1');

      expect(result).not.toHaveProperty('passwordHash');
      expect(result).not.toHaveProperty('refreshTokenHash');
      expect(result).toMatchObject({ id: 'user-1', email: 'jane@example.com' });
    });

    it('throws NotFoundException when the user no longer exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getMyProfile('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateProfile', () => {
    it('updates the username when it is free', async () => {
      prisma.user.findUnique.mockResolvedValue(null); // no conflicting user
      prisma.user.update.mockResolvedValue(buildUser({ username: 'newname' }));

      const result = await service.updateProfile('user-1', {
        username: 'newname',
      });

      expect(result.username).toBe('newname');
    });

    it('allows a user to "change" their username to the same value they already have', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-1' }));
      prisma.user.update.mockResolvedValue(buildUser({ username: 'jane' }));

      await expect(
        service.updateProfile('user-1', { username: 'jane' }),
      ).resolves.toMatchObject({ username: 'jane' });
    });

    it('throws ConflictException when the username is taken by someone else', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ id: 'someone-else' }),
      );

      await expect(
        service.updateProfile('user-1', { username: 'taken' }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('updates avatarUrl', async () => {
      prisma.user.update.mockResolvedValue(
        buildUser({ avatarUrl: 'https://example.com/avatar.png' }),
      );

      const result = await service.updateProfile('user-1', {
        avatarUrl: 'https://example.com/avatar.png',
      });

      expect(result.avatarUrl).toBe('https://example.com/avatar.png');
    });

    it('updates favoriteGenreIds', async () => {
      prisma.user.update.mockResolvedValue(
        buildUser({ favoriteGenreIds: [878, 18] }),
      );

      const result = await service.updateProfile('user-1', {
        favoriteGenreIds: [878, 18],
      });

      expect(result.favoriteGenreIds).toEqual([878, 18]);
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ favoriteGenreIds: [878, 18] }),
        }),
      );
    });
  });

  describe('updateAvatar', () => {
    it('sets the new avatarUrl', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ avatarUrl: null }));
      prisma.user.update.mockResolvedValue(
        buildUser({ avatarUrl: 'http://localhost:3001/uploads/avatars/new.png' }),
      );

      const result = await service.updateAvatar(
        'user-1',
        'http://localhost:3001/uploads/avatars/new.png',
      );

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { avatarUrl: 'http://localhost:3001/uploads/avatars/new.png' },
      });
      expect(result.avatarUrl).toBe('http://localhost:3001/uploads/avatars/new.png');
    });

    it('deletes the previous local avatar file when replacing one of our own uploads', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ avatarUrl: 'http://localhost:3001/uploads/avatars/old.png' }),
      );
      prisma.user.update.mockResolvedValue(
        buildUser({ avatarUrl: 'http://localhost:3001/uploads/avatars/new.png' }),
      );

      await service.updateAvatar('user-1', 'http://localhost:3001/uploads/avatars/new.png');

      expect(unlinkMock).toHaveBeenCalledTimes(1);
      expect(unlinkMock.mock.calls[0][0]).toContain('old.png');
    });

    it('does not try to delete an external (non-local) previous avatar URL', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ avatarUrl: 'https://example.com/avatar.png' }),
      );
      prisma.user.update.mockResolvedValue(
        buildUser({ avatarUrl: 'http://localhost:3001/uploads/avatars/new.png' }),
      );

      await service.updateAvatar('user-1', 'http://localhost:3001/uploads/avatars/new.png');

      expect(unlinkMock).not.toHaveBeenCalled();
    });

    it('does not try to delete anything when there was no previous avatar', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ avatarUrl: null }));
      prisma.user.update.mockResolvedValue(
        buildUser({ avatarUrl: 'http://localhost:3001/uploads/avatars/new.png' }),
      );

      await service.updateAvatar('user-1', 'http://localhost:3001/uploads/avatars/new.png');

      expect(unlinkMock).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the user no longer exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateAvatar('missing', 'http://localhost:3001/uploads/avatars/new.png'),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('does not fail the request when deleting the old file errors', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ avatarUrl: 'http://localhost:3001/uploads/avatars/old.png' }),
      );
      prisma.user.update.mockResolvedValue(
        buildUser({ avatarUrl: 'http://localhost:3001/uploads/avatars/new.png' }),
      );
      unlinkMock.mockRejectedValueOnce(new Error('ENOENT'));

      await expect(
        service.updateAvatar('user-1', 'http://localhost:3001/uploads/avatars/new.png'),
      ).resolves.toMatchObject({ avatarUrl: 'http://localhost:3001/uploads/avatars/new.png' });
    });
  });

  describe('getPublicProfile', () => {
    it('throws NotFoundException for an unknown username', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getPublicProfile('ghost')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('never includes email in the public profile', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.rating.count.mockResolvedValue(0);
      prisma.rating.aggregate.mockResolvedValue({ _avg: { overall: null } });
      prisma.watchlistItem.count.mockResolvedValue(0);
      prisma.favoriteMovie.count.mockResolvedValue(0);
      prisma.favoriteMovie.findMany.mockResolvedValue([]);
      prisma.rating.findMany.mockResolvedValue([]);
      prisma.watchlistItem.findMany.mockResolvedValue([]);

      const result = await service.getPublicProfile('jane');

      expect(result.user).not.toHaveProperty('email');
      expect(JSON.stringify(result)).not.toContain('jane@example.com');
      expect(result.user).toMatchObject({ username: 'jane' });
    });

    it('computes ratingsCount and averageRating from Rating rows', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.rating.count.mockResolvedValue(3);
      prisma.rating.aggregate.mockResolvedValue({ _avg: { overall: 8.333 } });
      prisma.watchlistItem.count.mockResolvedValue(0);
      prisma.favoriteMovie.count.mockResolvedValue(0);
      prisma.favoriteMovie.findMany.mockResolvedValue([]);
      prisma.rating.findMany.mockResolvedValue([]);
      prisma.watchlistItem.findMany.mockResolvedValue([]);

      const result = await service.getPublicProfile('jane');

      expect(result.stats.ratingsCount).toBe(3);
      expect(result.stats.averageRating).toBe(8.3);
    });

    it('computes watched/watching/planned counts from WatchlistItem status', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.rating.count.mockResolvedValue(0);
      prisma.rating.aggregate.mockResolvedValue({ _avg: { overall: null } });
      prisma.watchlistItem.count
        .mockResolvedValueOnce(4) // watched
        .mockResolvedValueOnce(2) // watching
        .mockResolvedValueOnce(1); // planned
      prisma.favoriteMovie.count.mockResolvedValue(0);
      prisma.favoriteMovie.findMany.mockResolvedValue([]);
      prisma.rating.findMany.mockResolvedValue([]);
      prisma.watchlistItem.findMany.mockResolvedValue([]);

      const result = await service.getPublicProfile('jane');

      expect(result.stats).toMatchObject({
        watchedCount: 4,
        watchingCount: 2,
        plannedCount: 1,
      });
    });

    it('returns a zero average without NaN when the user has no ratings', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.rating.count.mockResolvedValue(0);
      prisma.rating.aggregate.mockResolvedValue({ _avg: { overall: null } });
      prisma.watchlistItem.count.mockResolvedValue(0);
      prisma.favoriteMovie.count.mockResolvedValue(0);
      prisma.favoriteMovie.findMany.mockResolvedValue([]);
      prisma.rating.findMany.mockResolvedValue([]);
      prisma.watchlistItem.findMany.mockResolvedValue([]);

      const result = await service.getPublicProfile('jane');

      expect(result.stats.averageRating).toBe(0);
      expect(Number.isNaN(result.stats.averageRating)).toBe(false);
    });

    it('includes recentRatings and recentlyWatched built from movie rows', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.rating.count.mockResolvedValue(1);
      prisma.rating.aggregate.mockResolvedValue({ _avg: { overall: 9 } });
      prisma.watchlistItem.count.mockResolvedValue(1);
      prisma.favoriteMovie.count.mockResolvedValue(1);
      prisma.favoriteMovie.findMany.mockResolvedValue([
        { movie: buildMovie() },
      ]);
      prisma.rating.findMany.mockResolvedValue([
        { overall: 9, review: 'Great', containsSpoiler: true, createdAt: new Date(), updatedAt: new Date(), movie: buildMovie() },
      ]);
      prisma.watchlistItem.findMany.mockResolvedValue([
        { updatedAt: new Date(), movie: buildMovie() },
      ]);

      const result = await service.getPublicProfile('jane');

      expect(result.favoriteMovies).toHaveLength(1);
      expect(result.favoriteMovies[0]).toMatchObject({ tmdbId: 157336 });
      expect(result.recentRatings[0]).toMatchObject({
        tmdbId: 157336,
        overall: 9,
        review: 'Great',
        containsSpoiler: true,
      });
      expect(result.recentlyWatched[0]).toMatchObject({ tmdbId: 157336 });
    });
  });

  describe('getMyFavorite', () => {
    it('returns null when the movie was never stored locally', async () => {
      movieCatalog.findMovie.mockResolvedValue(null);

      const result = await service.getMyFavorite(
        'user-1',
        999999,
        MediaType.MOVIE,
      );

      expect(result).toBeNull();
    });

    it('returns null when the movie exists but was never favorited', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.favoriteMovie.findUnique.mockResolvedValue(null);

      const result = await service.getMyFavorite(
        'user-1',
        157336,
        MediaType.MOVIE,
      );

      expect(result).toBeNull();
    });

    it('returns the favorite card when it exists', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.favoriteMovie.findUnique.mockResolvedValue({ id: 'fav-1' });

      const result = await service.getMyFavorite(
        'user-1',
        157336,
        MediaType.MOVIE,
      );

      expect(result).toMatchObject({ tmdbId: 157336 });
    });
  });

  describe('addFavorite', () => {
    it('creates the Movie via MovieCatalogService then favorites it', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.favoriteMovie.findUnique.mockResolvedValue(null);
      prisma.favoriteMovie.create.mockResolvedValue({});

      const result = await service.addFavorite('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
      });

      expect(movieCatalog.findOrCreateMovie).toHaveBeenCalledWith(
        157336,
        MediaType.MOVIE,
      );
      expect(prisma.favoriteMovie.create).toHaveBeenCalledWith({
        data: { userId: 'user-1', movieId: 'movie-1' },
      });
      expect(result).toMatchObject({ tmdbId: 157336 });
      expect(activity.record).toHaveBeenCalledWith(
        { userId: 'user-1', movieId: 'movie-1', type: ActivityType.FAVORITED_TITLE },
        prisma,
      );
    });

    it('does not create a duplicate when the favorite already exists', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.favoriteMovie.findUnique.mockResolvedValue({ id: 'fav-1' });

      await service.addFavorite('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
      });

      expect(prisma.favoriteMovie.create).not.toHaveBeenCalled();
    });

    it('treats MOVIE and TV with the same tmdbId as independent favorites', async () => {
      movieCatalog.findOrCreateMovie
        .mockResolvedValueOnce(buildMovie({ id: 'movie-a', mediaType: MediaType.MOVIE }))
        .mockResolvedValueOnce(buildMovie({ id: 'movie-b', mediaType: MediaType.TV }));
      prisma.favoriteMovie.findUnique.mockResolvedValue(null);
      prisma.favoriteMovie.create.mockResolvedValue({});

      await service.addFavorite('user-1', { tmdbId: 157336, mediaType: MediaType.MOVIE });
      await service.addFavorite('user-1', { tmdbId: 157336, mediaType: MediaType.TV });

      expect(prisma.favoriteMovie.create).toHaveBeenNthCalledWith(1, {
        data: { userId: 'user-1', movieId: 'movie-a' },
      });
      expect(prisma.favoriteMovie.create).toHaveBeenNthCalledWith(2, {
        data: { userId: 'user-1', movieId: 'movie-b' },
      });
    });
  });

  describe('removeFavorite', () => {
    it('removes an existing favorite', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.favoriteMovie.findUnique.mockResolvedValue({ id: 'fav-1' });
      prisma.favoriteMovie.delete.mockResolvedValue({});

      await service.removeFavorite('user-1', 157336, MediaType.MOVIE);

      expect(prisma.favoriteMovie.delete).toHaveBeenCalledWith({
        where: { id: 'fav-1' },
      });
    });

    it('throws NotFoundException when the movie was never stored locally', async () => {
      movieCatalog.findMovie.mockResolvedValue(null);

      await expect(
        service.removeFavorite('user-1', 999999, MediaType.MOVIE),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when the movie exists but was never favorited', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.favoriteMovie.findUnique.mockResolvedValue(null);

      await expect(
        service.removeFavorite('user-1', 157336, MediaType.MOVIE),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
