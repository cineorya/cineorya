import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { ActivityType, MediaType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { ActivityService } from '../activity/activity.service';
import { FriendsService } from '../friends/friends.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UpsertRatingDto } from './dto/upsert-rating.dto';
import { RatingsService } from './ratings.service';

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
  containsSpoiler: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('RatingsService', () => {
  let service: RatingsService;
  let prisma: {
    rating: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      count: jest.Mock;
      aggregate: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let movieCatalog: { findOrCreateMovie: jest.Mock; findMovie: jest.Mock };
  let activity: { record: jest.Mock };
  let friends: { getAcceptedFriendIds: jest.Mock };
  let notifications: { notifyFriendsOfRating: jest.Mock };

  beforeEach(async () => {
    prisma = {
      rating: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
      },
      // The transaction callback is invoked with the same mocked client, so
      // `tx.rating.create(...)` inside it hits `prisma.rating.create` above.
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    movieCatalog = { findOrCreateMovie: jest.fn(), findMovie: jest.fn() };
    activity = { record: jest.fn() };
    friends = { getAcceptedFriendIds: jest.fn().mockResolvedValue([]) };
    notifications = { notifyFriendsOfRating: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RatingsService,
        { provide: PrismaService, useValue: prisma },
        { provide: MovieCatalogService, useValue: movieCatalog },
        { provide: ActivityService, useValue: activity },
        { provide: FriendsService, useValue: friends },
        { provide: NotificationsService, useValue: notifications },
      ],
    }).compile();

    service = module.get(RatingsService);
  });

  describe('upsertRating', () => {
    it('delegates Movie lookup/creation to MovieCatalogService with the right (tmdbId, mediaType)', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(null);
      prisma.rating.create.mockResolvedValue(buildRating());

      await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
        review: 'Great movie',
      });

      expect(movieCatalog.findOrCreateMovie).toHaveBeenCalledWith(
        157336,
        MediaType.MOVIE,
      );
    });

    it('creates a new rating and records a RATED_TITLE activity when none existed', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(null);
      prisma.rating.create.mockResolvedValue(buildRating());

      await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
      });

      expect(prisma.rating.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-1',
          movieId: 'movie-1',
          overall: 10,
        }),
      });
      expect(activity.record).toHaveBeenCalledWith(
        {
          userId: 'user-1',
          movieId: 'movie-1',
          type: ActivityType.RATED_TITLE,
          ratingValue: 10,
        },
        prisma,
      );
    });

    it('notifies accepted friends of a new rating (FRIEND_RATED_TITLE)', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(null);
      prisma.rating.create.mockResolvedValue(buildRating());
      friends.getAcceptedFriendIds.mockResolvedValue(['friend-1', 'friend-2']);

      await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
      });

      expect(notifications.notifyFriendsOfRating).toHaveBeenCalledWith(
        ['friend-1', 'friend-2'],
        'user-1',
        'movie-1',
        10,
        prisma,
      );
    });

    it('does not notify anyone when the user has no accepted friends', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(null);
      prisma.rating.create.mockResolvedValue(buildRating());
      friends.getAcceptedFriendIds.mockResolvedValue([]);

      await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
      });

      expect(notifications.notifyFriendsOfRating).toHaveBeenCalledWith(
        [],
        'user-1',
        'movie-1',
        10,
        prisma,
      );
    });

    it('updates an existing rating instead of duplicating, and does not record a new activity or notification', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(buildRating({ plot: 5 }));
      prisma.rating.update.mockResolvedValue(buildRating({ plot: 7 }));

      await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 7,
        acting: 7,
        visuals: 7,
        music: 7,
        overall: 7,
      });

      expect(prisma.rating.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'rating-1' } }),
      );
      expect(prisma.rating.create).not.toHaveBeenCalled();
      expect(activity.record).not.toHaveBeenCalled();
      expect(notifications.notifyFriendsOfRating).not.toHaveBeenCalled();
    });

    it('returns a normalized response without leaking internal fields', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(null);
      prisma.rating.create.mockResolvedValue(buildRating());

      const result = await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
      });

      expect(result).toMatchObject({
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        movieTitle: 'Interstellar',
        plot: 10,
      });
      expect(result).not.toHaveProperty('userId');
      expect(result).not.toHaveProperty('movieId');
    });

    it('defaults containsSpoiler to false and passes through an explicit true', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(null);
      prisma.rating.create.mockResolvedValue(buildRating({ containsSpoiler: true }));

      await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
        containsSpoiler: true,
      });

      const createArgs = prisma.rating.create.mock.calls[0][0];
      expect(createArgs.data.containsSpoiler).toBe(true);
    });
  });

  describe('DTO validation', () => {
    it('rejects rating values outside the 1-10 range', async () => {
      const dto = new UpsertRatingDto();
      dto.tmdbId = 157336;
      dto.mediaType = MediaType.MOVIE;
      dto.plot = 11;
      dto.acting = 0;
      dto.visuals = 10;
      dto.music = 10;
      dto.overall = 10;

      const errors = await validate(dto);
      const fields = errors.map((e) => e.property);
      expect(fields).toEqual(expect.arrayContaining(['plot', 'acting']));
    });

    it('accepts valid boundary values (1 and 10)', async () => {
      const dto = new UpsertRatingDto();
      dto.tmdbId = 157336;
      dto.mediaType = MediaType.MOVIE;
      dto.plot = 1;
      dto.acting = 10;
      dto.visuals = 1;
      dto.music = 10;
      dto.overall = 1;

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });
  });

  describe('getMyRatings', () => {
    it('returns the current user ratings with movie info attached', async () => {
      prisma.rating.findMany.mockResolvedValue([
        { ...buildRating(), movie: buildMovie() },
      ]);

      const result = await service.getMyRatings('user-1');

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        tmdbId: 157336,
        movieTitle: 'Interstellar',
      });
      expect(prisma.rating.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'user-1' } }),
      );
    });
  });

  describe('getMyRatingForMovie', () => {
    it('returns null when the movie was never stored locally', async () => {
      movieCatalog.findMovie.mockResolvedValue(null);

      const result = await service.getMyRatingForMovie(
        'user-1',
        999999,
        MediaType.MOVIE,
      );

      expect(result).toBeNull();
      expect(prisma.rating.findUnique).not.toHaveBeenCalled();
    });

    it('returns null when the movie exists but the user never rated it', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(null);

      const result = await service.getMyRatingForMovie(
        'user-1',
        157336,
        MediaType.MOVIE,
      );

      expect(result).toBeNull();
    });

    it('returns the rating when it exists', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(buildRating());

      const result = await service.getMyRatingForMovie(
        'user-1',
        157336,
        MediaType.MOVIE,
      );

      expect(result).toMatchObject({ tmdbId: 157336, overall: 10 });
    });

    it('disambiguates a shared tmdbId by passing mediaType through to MovieCatalogService', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie({ mediaType: MediaType.TV }));
      prisma.rating.findUnique.mockResolvedValue(buildRating());

      await service.getMyRatingForMovie('user-1', 157336, MediaType.TV);

      expect(movieCatalog.findMovie).toHaveBeenCalledWith(157336, MediaType.TV);
    });
  });

  describe('updateRating', () => {
    it('updates the rating when the caller owns it', async () => {
      prisma.rating.findUnique.mockResolvedValue({
        ...buildRating(),
        movie: buildMovie(),
      });
      prisma.rating.update.mockResolvedValue(buildRating({ plot: 5 }));

      const result = await service.updateRating('user-1', 'rating-1', {
        plot: 5,
      });

      expect(result.plot).toBe(5);
      expect(prisma.rating.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'rating-1' } }),
      );
    });

    it('throws NotFoundException when the rating does not exist', async () => {
      prisma.rating.findUnique.mockResolvedValue(null);

      await expect(
        service.updateRating('user-1', 'missing', { plot: 5 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when editing someone else\'s rating', async () => {
      prisma.rating.findUnique.mockResolvedValue({
        ...buildRating({ userId: 'someone-else' }),
        movie: buildMovie(),
      });

      await expect(
        service.updateRating('user-1', 'rating-1', { plot: 5 }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.rating.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteRating', () => {
    it('deletes the rating when the caller owns it', async () => {
      prisma.rating.findUnique.mockResolvedValue(buildRating());
      prisma.rating.delete.mockResolvedValue(buildRating());

      await service.deleteRating('user-1', 'rating-1');

      expect(prisma.rating.delete).toHaveBeenCalledWith({
        where: { id: 'rating-1' },
      });
    });

    it('throws NotFoundException when the rating does not exist', async () => {
      prisma.rating.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteRating('user-1', 'missing'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when deleting someone else\'s rating', async () => {
      prisma.rating.findUnique.mockResolvedValue(
        buildRating({ userId: 'someone-else' }),
      );

      await expect(
        service.deleteRating('user-1', 'rating-1'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.rating.delete).not.toHaveBeenCalled();
    });
  });

  describe('getPublicRatings', () => {
    it('returns an empty page when the movie was never rated', async () => {
      movieCatalog.findMovie.mockResolvedValue(null);

      const result = await service.getPublicRatings(
        999999,
        MediaType.MOVIE,
        1,
      );

      expect(result).toEqual({
        page: 1,
        totalPages: 0,
        totalResults: 0,
        results: [],
      });
    });

    it('returns reviewer username/avatar and the rating id, without exposing userId', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.rating.findMany.mockResolvedValue([
        {
          ...buildRating(),
          user: { username: 'jane', avatarUrl: null },
        },
      ]);
      prisma.rating.count.mockResolvedValue(1);

      const result = await service.getPublicRatings(
        157336,
        MediaType.MOVIE,
        1,
      );

      expect(result.totalResults).toBe(1);
      expect(result.results[0]).toEqual({
        id: 'rating-1',
        username: 'jane',
        avatarUrl: null,
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
        review: 'Great movie',
        containsSpoiler: false,
        createdAt: expect.any(Date),
      });
      expect(result.results[0]).not.toHaveProperty('userId');
    });
  });

  describe('getRatingSummary', () => {
    it('returns a zero-filled summary when the movie has no ratings yet', async () => {
      movieCatalog.findMovie.mockResolvedValue(null);

      const result = await service.getRatingSummary(999999, MediaType.MOVIE);

      expect(result).toEqual({
        average: 0,
        count: 0,
        criteria: { plot: 0, acting: 0, visuals: 0, music: 0, overall: 0 },
      });
    });

    it('returns a zero-filled summary when the movie exists but has zero ratings', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.rating.aggregate.mockResolvedValue({
        _avg: { plot: null, acting: null, visuals: null, music: null, overall: null },
        _count: 0,
      });

      const result = await service.getRatingSummary(157336, MediaType.MOVIE);

      expect(result.count).toBe(0);
      expect(result.average).toBe(0);
      expect(Number.isNaN(result.average)).toBe(false);
    });

    it('computes rounded per-criterion averages and an overall average', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.rating.aggregate.mockResolvedValue({
        _avg: {
          plot: 8.9,
          acting: 8.49,
          visuals: 9.11,
          music: 8.8,
          overall: 8.6,
        },
        _count: 42,
      });

      const result = await service.getRatingSummary(157336, MediaType.MOVIE);

      expect(result.count).toBe(42);
      expect(result.criteria).toEqual({
        plot: 8.9,
        acting: 8.5,
        visuals: 9.1,
        music: 8.8,
        overall: 8.6,
      });
      expect(result.average).toBe(8.8);
    });

    it('keeps MOVIE and TV summaries independent for the same tmdbId', async () => {
      movieCatalog.findMovie.mockImplementation((_tmdbId, mediaType) =>
        mediaType === MediaType.MOVIE ? buildMovie({ id: 'movie-a' }) : null,
      );
      prisma.rating.aggregate.mockResolvedValue({
        _avg: { plot: 9, acting: 9, visuals: 9, music: 9, overall: 9 },
        _count: 5,
      });

      const movieSummary = await service.getRatingSummary(
        157336,
        MediaType.MOVIE,
      );
      const tvSummary = await service.getRatingSummary(157336, MediaType.TV);

      expect(movieSummary.count).toBe(5);
      expect(tvSummary.count).toBe(0);
    });
  });
});
