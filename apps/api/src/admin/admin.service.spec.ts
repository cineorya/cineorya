import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MediaType, ReportReason, ReportTargetType, Role } from '@prisma/client';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminService } from './admin.service';

const buildUser = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'user-1',
  username: 'jane',
  email: 'jane@example.com',
  avatarUrl: null,
  role: Role.USER,
  createdAt: new Date(),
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
  genreIds: [878],
  voteAverage: 8.7,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const buildRating = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'rating-1',
  userId: 'user-1',
  movieId: 'movie-1',
  plot: 10,
  acting: 9,
  visuals: 10,
  music: 10,
  overall: 10,
  review: 'Great movie',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('AdminService', () => {
  let service: AdminService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      count: jest.Mock;
    };
    movie: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    rating: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    watchlistItem: { count: jest.Mock };
    favoriteMovie: { count: jest.Mock };
    friendship: { count: jest.Mock };
    report: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
  };
  let movieCatalog: { findOrCreateMovie: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      movie: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      rating: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      watchlistItem: { count: jest.fn() },
      favoriteMovie: { count: jest.fn() },
      friendship: { count: jest.fn() },
      report: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
    };
    movieCatalog = { findOrCreateMovie: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: prisma },
        { provide: MovieCatalogService, useValue: movieCatalog },
      ],
    }).compile();

    service = module.get(AdminService);
  });

  describe('getStats', () => {
    it('aggregates every count with plain COUNT queries', async () => {
      // Call order inside the service's single Promise.all: user, movie
      // (MOVIE), movie (TV), rating, rating (reviews), watchlistItem,
      // friendship, user (new last 7d), rating (ratings last 7d).
      prisma.user.count
        .mockResolvedValueOnce(10) // usersCount
        .mockResolvedValueOnce(2); // newUsersLast7Days
      prisma.movie.count.mockResolvedValueOnce(5).mockResolvedValueOnce(3);
      prisma.rating.count
        .mockResolvedValueOnce(20) // ratingsCount
        .mockResolvedValueOnce(4) // reviewsCount
        .mockResolvedValueOnce(6); // ratingsLast7Days
      prisma.watchlistItem.count.mockResolvedValue(15);
      prisma.friendship.count.mockResolvedValue(8);

      const result = await service.getStats();

      expect(result).toEqual({
        usersCount: 10,
        moviesCount: 5,
        tvShowsCount: 3,
        ratingsCount: 20,
        reviewsCount: 4,
        watchlistItemsCount: 15,
        friendshipsCount: 8,
        newUsersLast7Days: 2,
        ratingsLast7Days: 6,
      });
      expect(prisma.movie.count).toHaveBeenCalledWith({
        where: { mediaType: MediaType.MOVIE },
      });
      expect(prisma.movie.count).toHaveBeenCalledWith({
        where: { mediaType: MediaType.TV },
      });
      expect(prisma.rating.count).toHaveBeenCalledWith({
        where: { review: { not: null } },
      });
    });
  });

  describe('listUsers', () => {
    it('filters by role', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      await service.listUsers({ role: Role.ADMIN });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { role: Role.ADMIN } }),
      );
    });

    it('searches by username or email', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      await service.listUsers({ query: 'jane' });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { username: { contains: 'jane', mode: 'insensitive' } },
              { email: { contains: 'jane', mode: 'insensitive' } },
            ],
          },
        }),
      );
    });

    it('never leaks passwordHash or refreshTokenHash', async () => {
      prisma.user.findMany.mockResolvedValue([
        { ...buildUser(), _count: { ratings: 2, watchlistItems: 1 } },
      ]);
      prisma.user.count.mockResolvedValue(1);

      const result = await service.listUsers({});

      expect(result.results[0]).not.toHaveProperty('passwordHash');
      expect(result.results[0]).not.toHaveProperty('refreshTokenHash');
      expect(result.results[0]).toMatchObject({
        username: 'jane',
        email: 'jane@example.com',
        ratingsCount: 2,
        watchlistCount: 1,
      });
      // The select itself must never request the secret fields.
      const callArgs = prisma.user.findMany.mock.calls[0][0];
      expect(Object.keys(callArgs.select)).not.toContain('passwordHash');
      expect(Object.keys(callArgs.select)).not.toContain('refreshTokenHash');
    });
  });

  describe('getUserDetail', () => {
    it('throws NotFoundException for an unknown user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getUserDetail('missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns stats and recent ratings without secret fields', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.rating.count.mockResolvedValue(3);
      prisma.watchlistItem.count.mockResolvedValue(2);
      prisma.favoriteMovie.count.mockResolvedValue(1);
      prisma.rating.findMany.mockResolvedValue([
        { ...buildRating(), movie: buildMovie() },
      ]);

      const result = await service.getUserDetail('user-1');

      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.stats).toEqual({
        ratingsCount: 3,
        watchlistCount: 2,
        favoritesCount: 1,
      });
      expect(result.recentRatings[0]).toMatchObject({
        tmdbId: 157336,
        title: 'Interstellar',
        overall: 10,
      });
    });
  });

  describe('updateUserRole', () => {
    it('promotes a user to ADMIN', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.user.update.mockResolvedValue(buildUser({ role: Role.ADMIN }));

      const result = await service.updateUserRole('admin-1', 'user-1', Role.ADMIN);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { role: Role.ADMIN },
      });
      expect(result.role).toBe(Role.ADMIN);
    });

    it('forbids an admin from changing their own role', async () => {
      await expect(
        service.updateUserRole('admin-1', 'admin-1', Role.USER),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for an unknown target user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateUserRole('admin-1', 'missing', Role.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });

    it('never returns passwordHash/refreshTokenHash', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.user.update.mockResolvedValue(
        buildUser({ role: Role.ADMIN, passwordHash: 'hash', refreshTokenHash: 'hash2' }),
      );

      const result = await service.updateUserRole('admin-1', 'user-1', Role.ADMIN);

      expect(result).not.toHaveProperty('passwordHash');
      expect(result).not.toHaveProperty('refreshTokenHash');
    });
  });

  describe('deleteUser', () => {
    it('deletes the target user', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.user.delete.mockResolvedValue(buildUser());

      await service.deleteUser('admin-1', 'user-1');

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'user-1' } });
    });

    it('forbids an admin from deleting their own account', async () => {
      await expect(service.deleteUser('admin-1', 'admin-1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for an unknown target user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.deleteUser('admin-1', 'missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('listReviews', () => {
    it('only returns ratings with a non-null review', async () => {
      prisma.rating.findMany.mockResolvedValue([]);
      prisma.rating.count.mockResolvedValue(0);

      await service.listReviews({});

      expect(prisma.rating.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { review: { not: null } } }),
      );
    });

    it('searches across review text, username, and movie title', async () => {
      prisma.rating.findMany.mockResolvedValue([]);
      prisma.rating.count.mockResolvedValue(0);

      await service.listReviews({ query: 'great' });

      expect(prisma.rating.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { review: { contains: 'great', mode: 'insensitive' } },
            ]),
          }),
        }),
      );
    });

    it('maps results to ratingId/user/title shape', async () => {
      prisma.rating.findMany.mockResolvedValue([
        {
          ...buildRating(),
          user: { username: 'jane', avatarUrl: null },
          movie: buildMovie(),
        },
      ]);
      prisma.rating.count.mockResolvedValue(1);

      const result = await service.listReviews({});

      expect(result.results[0]).toMatchObject({
        ratingId: 'rating-1',
        review: 'Great movie',
        overall: 10,
        user: { username: 'jane' },
        title: { tmdbId: 157336, title: 'Interstellar' },
      });
    });
  });

  describe('deleteReview', () => {
    it('clears only the review text, leaving the numeric rating intact', async () => {
      prisma.rating.findUnique.mockResolvedValue(buildRating());

      await service.deleteReview('rating-1');

      expect(prisma.rating.update).toHaveBeenCalledWith({
        where: { id: 'rating-1' },
        data: { review: null },
      });
    });

    it('throws NotFoundException for an unknown rating', async () => {
      prisma.rating.findUnique.mockResolvedValue(null);

      await expect(service.deleteReview('missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('is a no-op when the review was already removed', async () => {
      prisma.rating.findUnique.mockResolvedValue(buildRating({ review: null }));

      await service.deleteReview('rating-1');

      expect(prisma.rating.update).not.toHaveBeenCalled();
    });
  });

  describe('listTitles', () => {
    it('filters by mediaType and search query', async () => {
      prisma.movie.findMany.mockResolvedValue([]);
      prisma.movie.count.mockResolvedValue(0);

      await service.listTitles({ mediaType: MediaType.TV, query: 'breaking' });

      expect(prisma.movie.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            mediaType: MediaType.TV,
            title: { contains: 'breaking', mode: 'insensitive' },
          },
        }),
      );
    });

    it('includes ratings/watchlist/favorites counts', async () => {
      prisma.movie.findMany.mockResolvedValue([
        {
          ...buildMovie(),
          _count: { ratings: 4, watchlistItems: 2, favoritedBy: 1 },
        },
      ]);
      prisma.movie.count.mockResolvedValue(1);

      const result = await service.listTitles({});

      expect(result.results[0]).toMatchObject({
        ratingsCount: 4,
        watchlistCount: 2,
        favoritesCount: 1,
      });
    });
  });

  describe('importTitle', () => {
    it('delegates to MovieCatalogService.findOrCreateMovie', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());

      const result = await service.importTitle(157336, MediaType.MOVIE);

      expect(movieCatalog.findOrCreateMovie).toHaveBeenCalledWith(
        157336,
        MediaType.MOVIE,
      );
      expect(result.tmdbId).toBe(157336);
    });
  });

  describe('updateTitle', () => {
    it('updates only the allowed local fields', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.movie.update.mockResolvedValue(
        buildMovie({ title: 'Interstellar (Director\'s Cut)' }),
      );

      await service.updateTitle('movie-1', { title: "Interstellar (Director's Cut)" });

      expect(prisma.movie.update).toHaveBeenCalledWith({
        where: { id: 'movie-1' },
        data: {
          title: "Interstellar (Director's Cut)",
          originalTitle: undefined,
          overview: undefined,
          posterPath: undefined,
          backdropPath: undefined,
          releaseDate: undefined,
        },
      });
    });

    it('throws NotFoundException for an unknown title', async () => {
      prisma.movie.findUnique.mockResolvedValue(null);

      await expect(
        service.updateTitle('missing', { title: 'New Title' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('never passes tmdbId/mediaType/id through to the update call', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.movie.update.mockResolvedValue(buildMovie());

      await service.updateTitle('movie-1', { title: 'New Title' });

      const updateArgs = prisma.movie.update.mock.calls[0][0];
      expect(updateArgs.data).not.toHaveProperty('tmdbId');
      expect(updateArgs.data).not.toHaveProperty('mediaType');
      expect(updateArgs.data).not.toHaveProperty('id');
    });
  });

  describe('listReports', () => {
    it('paginates and maps reports against a review', async () => {
      prisma.report.findMany.mockResolvedValue([
        {
          id: 'report-1',
          targetType: ReportTargetType.REVIEW,
          reason: ReportReason.SPAM,
          details: null,
          status: 'PENDING',
          createdAt: new Date(),
          reporter: { username: 'alex' },
          reportedRating: {
            id: 'rating-1',
            review: 'bad review',
            user: { username: 'jane' },
          },
          reportedUser: null,
        },
      ]);
      prisma.report.count.mockResolvedValue(1);

      const result = await service.listReports({ page: 1 });

      expect(result.results[0]).toMatchObject({
        id: 'report-1',
        reporter: { username: 'alex' },
        reportedReview: { ratingId: 'rating-1', review: 'bad review', author: 'jane' },
        reportedUser: null,
      });
    });

    it('filters by status when provided', async () => {
      prisma.report.findMany.mockResolvedValue([]);
      prisma.report.count.mockResolvedValue(0);

      await service.listReports({ page: 1, status: 'RESOLVED' as never });

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'RESOLVED' } }),
      );
    });
  });

  describe('resolveReport', () => {
    it('throws NotFoundException for an unknown report', async () => {
      prisma.report.findUnique.mockResolvedValue(null);

      await expect(
        service.resolveReport('missing', 'RESOLVED'),
      ).rejects.toThrow(NotFoundException);
    });

    it('updates the report status', async () => {
      prisma.report.findUnique.mockResolvedValue({ id: 'report-1' });
      prisma.report.update.mockResolvedValue({});

      await service.resolveReport('report-1', 'DISMISSED');

      expect(prisma.report.update).toHaveBeenCalledWith({
        where: { id: 'report-1' },
        data: { status: 'DISMISSED' },
      });
    });
  });
});
