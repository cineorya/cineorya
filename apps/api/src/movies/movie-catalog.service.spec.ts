import { Test, TestingModule } from '@nestjs/testing';
import { MediaType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TmdbService } from '../tmdb/tmdb.service';
import { TmdbMovieDetails, TmdbTvDetails } from '../tmdb/types/tmdb-raw.types';
import { MovieCatalogService } from './movie-catalog.service';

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

const tmdbMovieDetailsFixture: TmdbMovieDetails = {
  id: 157336,
  title: 'Interstellar',
  original_title: 'Interstellar',
  overview: 'A space odyssey',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  release_date: '2014-11-05',
  genres: [{ id: 878, name: 'Science Fiction' }, { id: 18, name: 'Drama' }],
  vote_average: 8.7,
};

const tmdbTvDetailsFixture: TmdbTvDetails = {
  id: 1396,
  name: 'Breaking Bad',
  original_name: 'Breaking Bad',
  overview: 'A chemistry teacher turns to crime',
  poster_path: '/bb.jpg',
  backdrop_path: '/bb-backdrop.jpg',
  first_air_date: '2008-01-20',
  genres: [{ id: 18, name: 'Drama' }, { id: 80, name: 'Crime' }],
  vote_average: 9.2,
};

describe('MovieCatalogService', () => {
  let service: MovieCatalogService;
  let prisma: { movie: { findUnique: jest.Mock; create: jest.Mock } };
  let tmdb: { getMovieDetails: jest.Mock; getTvDetails: jest.Mock };

  beforeEach(async () => {
    prisma = { movie: { findUnique: jest.fn(), create: jest.fn() } };
    tmdb = { getMovieDetails: jest.fn(), getTvDetails: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MovieCatalogService,
        { provide: PrismaService, useValue: prisma },
        { provide: TmdbService, useValue: tmdb },
      ],
    }).compile();

    service = module.get(MovieCatalogService);
  });

  describe('findOrCreateMovie', () => {
    it('looks up existing movies by the compound (tmdbId, mediaType) key', async () => {
      const existing = buildMovie();
      prisma.movie.findUnique.mockResolvedValue(existing);

      const result = await service.findOrCreateMovie(
        157336,
        MediaType.MOVIE,
      );

      expect(result).toBe(existing);
      expect(prisma.movie.findUnique).toHaveBeenCalledWith({
        where: { tmdbId_mediaType: { tmdbId: 157336, mediaType: MediaType.MOVIE } },
      });
      expect(tmdb.getMovieDetails).not.toHaveBeenCalled();
      expect(prisma.movie.create).not.toHaveBeenCalled();
    });

    it('creates a MOVIE row from TMDB when it does not exist yet', async () => {
      prisma.movie.findUnique.mockResolvedValue(null);
      tmdb.getMovieDetails.mockResolvedValue(tmdbMovieDetailsFixture);
      prisma.movie.create.mockResolvedValue(buildMovie());

      await service.findOrCreateMovie(157336, MediaType.MOVIE);

      expect(tmdb.getMovieDetails).toHaveBeenCalledWith(157336);
      const createArgs = prisma.movie.create.mock.calls[0][0].data;
      expect(createArgs).toMatchObject({
        tmdbId: 157336,
        title: 'Interstellar',
        mediaType: MediaType.MOVIE,
        genreIds: [878, 18],
        voteAverage: 8.7,
      });
    });

    it('creates a TV row from TMDB using the TV mapper when mediaType is TV', async () => {
      prisma.movie.findUnique.mockResolvedValue(null);
      tmdb.getTvDetails.mockResolvedValue(tmdbTvDetailsFixture);
      prisma.movie.create.mockResolvedValue(
        buildMovie({ tmdbId: 1396, title: 'Breaking Bad', mediaType: MediaType.TV }),
      );

      await service.findOrCreateMovie(1396, MediaType.TV);

      expect(tmdb.getTvDetails).toHaveBeenCalledWith(1396);
      expect(tmdb.getMovieDetails).not.toHaveBeenCalled();
      const createArgs = prisma.movie.create.mock.calls[0][0].data;
      expect(createArgs).toMatchObject({
        tmdbId: 1396,
        title: 'Breaking Bad',
        mediaType: MediaType.TV,
        genreIds: [18, 80],
        voteAverage: 9.2,
      });
    });

    it('treats the same tmdbId as two distinct entities for MOVIE vs TV', async () => {
      prisma.movie.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
      tmdb.getMovieDetails.mockResolvedValue(tmdbMovieDetailsFixture);
      tmdb.getTvDetails.mockResolvedValue(tmdbTvDetailsFixture);
      prisma.movie.create
        .mockResolvedValueOnce(buildMovie({ id: 'movie-movie', mediaType: MediaType.MOVIE }))
        .mockResolvedValueOnce(buildMovie({ id: 'movie-tv', mediaType: MediaType.TV }));

      const movieResult = await service.findOrCreateMovie(157336, MediaType.MOVIE);
      const tvResult = await service.findOrCreateMovie(157336, MediaType.TV);

      expect(movieResult.id).not.toBe(tvResult.id);
      expect(prisma.movie.findUnique).toHaveBeenNthCalledWith(1, {
        where: { tmdbId_mediaType: { tmdbId: 157336, mediaType: MediaType.MOVIE } },
      });
      expect(prisma.movie.findUnique).toHaveBeenNthCalledWith(2, {
        where: { tmdbId_mediaType: { tmdbId: 157336, mediaType: MediaType.TV } },
      });
    });
  });

  describe('findMovie', () => {
    it('returns null without calling TMDB when the movie is not stored locally', async () => {
      prisma.movie.findUnique.mockResolvedValue(null);

      const result = await service.findMovie(999999, MediaType.MOVIE);

      expect(result).toBeNull();
      expect(tmdb.getMovieDetails).not.toHaveBeenCalled();
    });

    it('returns the stored movie when it exists', async () => {
      const existing = buildMovie();
      prisma.movie.findUnique.mockResolvedValue(existing);

      const result = await service.findMovie(157336, MediaType.MOVIE);

      expect(result).toBe(existing);
    });
  });
});
