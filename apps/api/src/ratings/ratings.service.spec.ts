import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { MediaType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TmdbService } from '../tmdb/tmdb.service';
import { TmdbMovieDetails, TmdbTvDetails } from '../tmdb/types/tmdb-raw.types';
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
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const tmdbMovieDetailsFixture: TmdbMovieDetails = {
  id: 157336,
  title: 'Interstellar',
  original_title: 'Interstellar',
  overview: 'A space odyssey',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  release_date: '2014-11-05',
};

const tmdbTvDetailsFixture: TmdbTvDetails = {
  id: 1396,
  name: 'Breaking Bad',
  original_name: 'Breaking Bad',
  overview: 'A chemistry teacher turns to crime',
  poster_path: '/bb.jpg',
  backdrop_path: '/bb-backdrop.jpg',
  first_air_date: '2008-01-20',
};

describe('RatingsService', () => {
  let service: RatingsService;
  let prisma: {
    movie: { findUnique: jest.Mock; create: jest.Mock };
    rating: {
      upsert: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      count: jest.Mock;
      aggregate: jest.Mock;
    };
  };
  let tmdb: { getMovieDetails: jest.Mock; getTvDetails: jest.Mock };

  beforeEach(async () => {
    prisma = {
      movie: { findUnique: jest.fn(), create: jest.fn() },
      rating: {
        upsert: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
      },
    };
    tmdb = { getMovieDetails: jest.fn(), getTvDetails: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RatingsService,
        { provide: PrismaService, useValue: prisma },
        { provide: TmdbService, useValue: tmdb },
      ],
    }).compile();

    service = module.get(RatingsService);
  });

  describe('upsertRating', () => {
    it('creates the Movie locally from TMDB when it does not exist yet', async () => {
      prisma.movie.findUnique.mockResolvedValue(null);
      tmdb.getMovieDetails.mockResolvedValue(tmdbMovieDetailsFixture);
      const createdMovie = buildMovie();
      prisma.movie.create.mockResolvedValue(createdMovie);
      prisma.rating.upsert.mockResolvedValue(buildRating());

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

      expect(tmdb.getMovieDetails).toHaveBeenCalledWith(157336);
      expect(prisma.movie.create).toHaveBeenCalledTimes(1);
      const createArgs = prisma.movie.create.mock.calls[0][0].data;
      expect(createArgs).toMatchObject({
        tmdbId: 157336,
        title: 'Interstellar',
        mediaType: MediaType.MOVIE,
      });
    });

    it('creates a TV Movie row using the TV mapper when mediaType is TV', async () => {
      prisma.movie.findUnique.mockResolvedValue(null);
      tmdb.getTvDetails.mockResolvedValue(tmdbTvDetailsFixture);
      prisma.movie.create.mockResolvedValue(
        buildMovie({ tmdbId: 1396, title: 'Breaking Bad', mediaType: MediaType.TV }),
      );
      prisma.rating.upsert.mockResolvedValue(buildRating({ movieId: 'movie-1' }));

      await service.upsertRating('user-1', {
        tmdbId: 1396,
        mediaType: MediaType.TV,
        plot: 10,
        acting: 10,
        visuals: 9,
        music: 9,
        overall: 10,
      });

      expect(tmdb.getTvDetails).toHaveBeenCalledWith(1396);
      expect(tmdb.getMovieDetails).not.toHaveBeenCalled();
      const createArgs = prisma.movie.create.mock.calls[0][0].data;
      expect(createArgs).toMatchObject({
        tmdbId: 1396,
        title: 'Breaking Bad',
        mediaType: MediaType.TV,
      });
    });

    it('does not call TMDB when the Movie already exists locally', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.rating.upsert.mockResolvedValue(buildRating());

      await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 8,
        acting: 8,
        visuals: 8,
        music: 8,
        overall: 8,
      });

      expect(tmdb.getMovieDetails).not.toHaveBeenCalled();
      expect(prisma.movie.create).not.toHaveBeenCalled();
    });

    it('upserts on the unique (userId, movieId) pair so re-rating updates instead of duplicating', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.rating.upsert.mockResolvedValue(buildRating({ plot: 7 }));

      await service.upsertRating('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        plot: 7,
        acting: 7,
        visuals: 7,
        music: 7,
        overall: 7,
      });

      expect(prisma.rating.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_movieId: { userId: 'user-1', movieId: 'movie-1' } },
        }),
      );
    });

    it('returns a normalized response without leaking internal fields', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.rating.upsert.mockResolvedValue(buildRating());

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
      prisma.movie.findUnique.mockResolvedValue(null);

      const result = await service.getMyRatingForMovie('user-1', 999999);

      expect(result).toBeNull();
      expect(prisma.rating.findUnique).not.toHaveBeenCalled();
    });

    it('returns null when the movie exists but the user never rated it', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(null);

      const result = await service.getMyRatingForMovie('user-1', 157336);

      expect(result).toBeNull();
    });

    it('returns the rating when it exists', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.rating.findUnique.mockResolvedValue(buildRating());

      const result = await service.getMyRatingForMovie('user-1', 157336);

      expect(result).toMatchObject({ tmdbId: 157336, overall: 10 });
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
      prisma.movie.findUnique.mockResolvedValue(null);

      const result = await service.getPublicRatings(999999, 1);

      expect(result).toEqual({
        page: 1,
        totalPages: 0,
        totalResults: 0,
        results: [],
      });
    });

    it('returns reviewer username/avatar without exposing internal ids', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.rating.findMany.mockResolvedValue([
        {
          ...buildRating(),
          user: { username: 'jane', avatarUrl: null },
        },
      ]);
      prisma.rating.count.mockResolvedValue(1);

      const result = await service.getPublicRatings(157336, 1);

      expect(result.totalResults).toBe(1);
      expect(result.results[0]).toEqual({
        username: 'jane',
        avatarUrl: null,
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
        review: 'Great movie',
        createdAt: expect.any(Date),
      });
      expect(result.results[0]).not.toHaveProperty('userId');
    });
  });

  describe('getRatingSummary', () => {
    it('returns a zero-filled summary when the movie has no ratings yet', async () => {
      prisma.movie.findUnique.mockResolvedValue(null);

      const result = await service.getRatingSummary(999999);

      expect(result).toEqual({
        average: 0,
        count: 0,
        criteria: { plot: 0, acting: 0, visuals: 0, music: 0, overall: 0 },
      });
    });

    it('returns a zero-filled summary when the movie exists but has zero ratings', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
      prisma.rating.aggregate.mockResolvedValue({
        _avg: { plot: null, acting: null, visuals: null, music: null, overall: null },
        _count: 0,
      });

      const result = await service.getRatingSummary(157336);

      expect(result.count).toBe(0);
      expect(result.average).toBe(0);
      expect(Number.isNaN(result.average)).toBe(false);
    });

    it('computes rounded per-criterion averages and an overall average', async () => {
      prisma.movie.findUnique.mockResolvedValue(buildMovie());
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

      const result = await service.getRatingSummary(157336);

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
  });
});
