import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MediaType, WatchStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MovieCatalogService } from '../movies/movie-catalog.service';
import { TmdbService } from '../tmdb/tmdb.service';
import { WatchlistService } from './watchlist.service';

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

const buildTvMovie = (overrides: Partial<Record<string, unknown>> = {}) =>
  buildMovie({
    id: 'movie-tv-1',
    tmdbId: 1396,
    title: 'Breaking Bad',
    mediaType: MediaType.TV,
    ...overrides,
  });

const buildItem = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'item-1',
  userId: 'user-1',
  movieId: 'movie-1',
  status: WatchStatus.PLANNED,
  currentSeason: null as number | null,
  currentEpisode: null as number | null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('WatchlistService', () => {
  let service: WatchlistService;
  let prisma: {
    watchlistItem: {
      upsert: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      count: jest.Mock;
    };
  };
  let movieCatalog: { findOrCreateMovie: jest.Mock; findMovie: jest.Mock };
  let tmdb: { getTvSeasonDetails: jest.Mock };

  beforeEach(async () => {
    prisma = {
      watchlistItem: {
        upsert: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
    };
    movieCatalog = { findOrCreateMovie: jest.fn(), findMovie: jest.fn() };
    tmdb = { getTvSeasonDetails: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WatchlistService,
        { provide: PrismaService, useValue: prisma },
        { provide: MovieCatalogService, useValue: movieCatalog },
        { provide: TmdbService, useValue: tmdb },
      ],
    }).compile();

    service = module.get(WatchlistService);
  });

  describe('upsertItem — MOVIE', () => {
    it('creates/looks up the Movie via MovieCatalogService and stores no season/episode', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.watchlistItem.upsert.mockResolvedValue(buildItem());

      const result = await service.upsertItem('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        status: WatchStatus.PLANNED,
      });

      expect(movieCatalog.findOrCreateMovie).toHaveBeenCalledWith(
        157336,
        MediaType.MOVIE,
      );
      expect(prisma.watchlistItem.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            currentSeason: null,
            currentEpisode: null,
          }),
        }),
      );
      expect(result.currentSeason).toBeNull();
      expect(result.currentEpisode).toBeNull();
    });

    it('upserts on (userId, movieId) so adding twice updates rather than duplicating', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildMovie());
      prisma.watchlistItem.upsert.mockResolvedValue(
        buildItem({ status: WatchStatus.WATCHED }),
      );

      await service.upsertItem('user-1', {
        tmdbId: 157336,
        mediaType: MediaType.MOVIE,
        status: WatchStatus.WATCHED,
      });

      expect(prisma.watchlistItem.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_movieId: { userId: 'user-1', movieId: 'movie-1' } },
        }),
      );
    });
  });

  describe('upsertItem — TV', () => {
    it('stores currentSeason/currentEpisode after validating against TMDB', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildTvMovie());
      tmdb.getTvSeasonDetails.mockResolvedValue({
        id: 1,
        season_number: 2,
        episodes: Array.from({ length: 10 }, (_, i) => ({ episode_number: i + 1 })),
      });
      prisma.watchlistItem.upsert.mockResolvedValue(
        buildItem({
          movieId: 'movie-tv-1',
          status: WatchStatus.WATCHING,
          currentSeason: 2,
          currentEpisode: 5,
        }),
      );

      const result = await service.upsertItem('user-1', {
        tmdbId: 1396,
        mediaType: MediaType.TV,
        status: WatchStatus.WATCHING,
        currentSeason: 2,
        currentEpisode: 5,
      });

      expect(tmdb.getTvSeasonDetails).toHaveBeenCalledWith(1396, 2);
      expect(result.currentSeason).toBe(2);
      expect(result.currentEpisode).toBe(5);
    });

    it('rejects an episode number beyond the season episode count', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildTvMovie());
      tmdb.getTvSeasonDetails.mockResolvedValue({
        id: 1,
        season_number: 2,
        episodes: Array.from({ length: 5 }, (_, i) => ({ episode_number: i + 1 })),
      });

      await expect(
        service.upsertItem('user-1', {
          tmdbId: 1396,
          mediaType: MediaType.TV,
          status: WatchStatus.WATCHING,
          currentSeason: 2,
          currentEpisode: 99,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a season that does not exist on TMDB', async () => {
      movieCatalog.findOrCreateMovie.mockResolvedValue(buildTvMovie());
      tmdb.getTvSeasonDetails.mockRejectedValue(
        new NotFoundException('Not found on TMDB'),
      );

      await expect(
        service.upsertItem('user-1', {
          tmdbId: 1396,
          mediaType: MediaType.TV,
          status: WatchStatus.WATCHING,
          currentSeason: 99,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getWatchlist', () => {
    it('filters by status', async () => {
      prisma.watchlistItem.findMany.mockResolvedValue([]);
      prisma.watchlistItem.count.mockResolvedValue(0);

      await service.getWatchlist('user-1', { status: WatchStatus.WATCHING });

      expect(prisma.watchlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', status: WatchStatus.WATCHING },
        }),
      );
    });

    it('filters by mediaType', async () => {
      prisma.watchlistItem.findMany.mockResolvedValue([]);
      prisma.watchlistItem.count.mockResolvedValue(0);

      await service.getWatchlist('user-1', { mediaType: MediaType.TV });

      expect(prisma.watchlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', movie: { mediaType: MediaType.TV } },
        }),
      );
    });

    it('returns items with movie card fields attached', async () => {
      prisma.watchlistItem.findMany.mockResolvedValue([
        { ...buildItem(), movie: buildMovie() },
      ]);
      prisma.watchlistItem.count.mockResolvedValue(1);

      const result = await service.getWatchlist('user-1', {});

      expect(result.totalResults).toBe(1);
      expect(result.results[0]).toMatchObject({
        tmdbId: 157336,
        title: 'Interstellar',
        status: WatchStatus.PLANNED,
      });
    });
  });

  describe('getItem', () => {
    it('returns null when the movie was never stored locally', async () => {
      movieCatalog.findMovie.mockResolvedValue(null);

      const result = await service.getItem('user-1', 999999, MediaType.MOVIE);

      expect(result).toBeNull();
      expect(prisma.watchlistItem.findUnique).not.toHaveBeenCalled();
    });

    it('returns null when the movie exists but has no watchlist item for this user', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.watchlistItem.findUnique.mockResolvedValue(null);

      const result = await service.getItem('user-1', 157336, MediaType.MOVIE);

      expect(result).toBeNull();
    });

    it('returns the item when it exists', async () => {
      movieCatalog.findMovie.mockResolvedValue(buildMovie());
      prisma.watchlistItem.findUnique.mockResolvedValue(buildItem());

      const result = await service.getItem('user-1', 157336, MediaType.MOVIE);

      expect(result).toMatchObject({ tmdbId: 157336 });
    });
  });

  describe('updateItem', () => {
    it('updates status for the owner', async () => {
      prisma.watchlistItem.findUnique.mockResolvedValue({
        ...buildItem(),
        movie: buildMovie(),
      });
      prisma.watchlistItem.update.mockResolvedValue(
        buildItem({ status: WatchStatus.WATCHED }),
      );

      const result = await service.updateItem('user-1', 'item-1', {
        status: WatchStatus.WATCHED,
      });

      expect(result.status).toBe(WatchStatus.WATCHED);
    });

    it('updates TV progress after validating against TMDB', async () => {
      prisma.watchlistItem.findUnique.mockResolvedValue({
        ...buildItem({ movieId: 'movie-tv-1', currentSeason: 1, currentEpisode: 3 }),
        movie: buildTvMovie(),
      });
      tmdb.getTvSeasonDetails.mockResolvedValue({
        id: 1,
        season_number: 2,
        episodes: Array.from({ length: 10 }, (_, i) => ({ episode_number: i + 1 })),
      });
      prisma.watchlistItem.update.mockResolvedValue(
        buildItem({ currentSeason: 2, currentEpisode: 5 }),
      );

      await service.updateItem('user-1', 'item-1', {
        currentSeason: 2,
        currentEpisode: 5,
      });

      expect(tmdb.getTvSeasonDetails).toHaveBeenCalledWith(1396, 2);
    });

    it('ignores season/episode for a MOVIE item', async () => {
      prisma.watchlistItem.findUnique.mockResolvedValue({
        ...buildItem(),
        movie: buildMovie(),
      });
      prisma.watchlistItem.update.mockResolvedValue(buildItem());

      await service.updateItem('user-1', 'item-1', {
        currentSeason: 2,
        currentEpisode: 5,
      });

      expect(prisma.watchlistItem.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            currentSeason: null,
            currentEpisode: null,
          }),
        }),
      );
    });

    it('throws NotFoundException when the item does not exist', async () => {
      prisma.watchlistItem.findUnique.mockResolvedValue(null);

      await expect(
        service.updateItem('user-1', 'missing', { status: WatchStatus.WATCHED }),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws ForbiddenException when editing someone else's item", async () => {
      prisma.watchlistItem.findUnique.mockResolvedValue({
        ...buildItem({ userId: 'someone-else' }),
        movie: buildMovie(),
      });

      await expect(
        service.updateItem('user-1', 'item-1', { status: WatchStatus.WATCHED }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.watchlistItem.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteItem', () => {
    it('deletes the item for the owner', async () => {
      prisma.watchlistItem.findUnique.mockResolvedValue(buildItem());
      prisma.watchlistItem.delete.mockResolvedValue(buildItem());

      await service.deleteItem('user-1', 'item-1');

      expect(prisma.watchlistItem.delete).toHaveBeenCalledWith({
        where: { id: 'item-1' },
      });
    });

    it('throws NotFoundException when the item does not exist', async () => {
      prisma.watchlistItem.findUnique.mockResolvedValue(null);

      await expect(service.deleteItem('user-1', 'missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it("throws ForbiddenException when deleting someone else's item", async () => {
      prisma.watchlistItem.findUnique.mockResolvedValue(
        buildItem({ userId: 'someone-else' }),
      );

      await expect(service.deleteItem('user-1', 'item-1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.watchlistItem.delete).not.toHaveBeenCalled();
    });
  });
});
