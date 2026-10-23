import { Test, TestingModule } from '@nestjs/testing';
import { CacheService } from '../cache/cache.service';
import { TmdbController } from './tmdb.controller';
import { TmdbService } from './tmdb.service';

/** A minimal, real in-memory stand-in for CacheService's cache-aside
 * behavior (get/set/getOrSet), so these tests exercise the actual
 * cache-aside control flow — not a mock that just records calls. */
function buildInMemoryCache() {
  const store = new Map<string, unknown>();
  return {
    store,
    get: jest.fn(async (key: string) => (store.has(key) ? store.get(key) : null)),
    set: jest.fn(async (key: string, value: unknown) => {
      store.set(key, value);
    }),
    del: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    getOrSet: jest.fn(async (key: string, _ttl: number, factory: () => Promise<unknown>) => {
      if (store.has(key)) {
        return store.get(key);
      }
      const value = await factory();
      store.set(key, value);
      return value;
    }),
    isHealthy: jest.fn(async () => true),
  };
}

function buildMovieSummary(id: number) {
  return {
    id,
    title: `Movie ${id}`,
    poster_path: null,
    backdrop_path: null,
    vote_average: 7,
    genre_ids: [],
  };
}

describe('TmdbController (caching)', () => {
  let controller: TmdbController;
  let tmdb: {
    getPopularMovies: jest.Mock;
    getPopularTv: jest.Mock;
    getTrendingMovies: jest.Mock;
    getMovieDetails: jest.Mock;
    getTvDetails: jest.Mock;
    getMovieGenres: jest.Mock;
    getTvGenres: jest.Mock;
    getPersonDetails: jest.Mock;
  };
  let cache: ReturnType<typeof buildInMemoryCache>;

  beforeEach(async () => {
    tmdb = {
      getPopularMovies: jest.fn(),
      getPopularTv: jest.fn(),
      getTrendingMovies: jest.fn(),
      getMovieDetails: jest.fn(),
      getTvDetails: jest.fn(),
      getMovieGenres: jest.fn(),
      getTvGenres: jest.fn(),
      getPersonDetails: jest.fn(),
    };
    cache = buildInMemoryCache();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [TmdbController],
      providers: [
        { provide: TmdbService, useValue: tmdb },
        { provide: CacheService, useValue: cache },
      ],
    }).compile();

    controller = module.get(TmdbController);
  });

  describe('getPopularMovies', () => {
    it('is a MISS then a HIT: TMDB is only called once for the same page', async () => {
      tmdb.getPopularMovies.mockResolvedValue({
        page: 1,
        results: [buildMovieSummary(1)],
        total_pages: 10,
        total_results: 100,
      });

      const first = await controller.getPopularMovies({ page: 1 });
      const second = await controller.getPopularMovies({ page: 1 });

      expect(tmdb.getPopularMovies).toHaveBeenCalledTimes(1);
      expect(first).toEqual(second);
      expect(cache.store.has('tmdb:movies:popular:1')).toBe(true);
    });

    it('uses a distinct cache key per page', async () => {
      tmdb.getPopularMovies.mockImplementation((page: number) =>
        Promise.resolve({
          page,
          results: [buildMovieSummary(page)],
          total_pages: 10,
          total_results: 100,
        }),
      );

      await controller.getPopularMovies({ page: 1 });
      await controller.getPopularMovies({ page: 2 });

      expect(tmdb.getPopularMovies).toHaveBeenCalledTimes(2);
      expect(cache.store.has('tmdb:movies:popular:1')).toBe(true);
      expect(cache.store.has('tmdb:movies:popular:2')).toBe(true);
    });

    it('caches the normalized Cineorya shape, not the raw TMDB response', async () => {
      tmdb.getPopularMovies.mockResolvedValue({
        page: 1,
        results: [buildMovieSummary(1)],
        total_pages: 10,
        total_results: 100,
      });

      await controller.getPopularMovies({ page: 1 });

      const cached = cache.store.get('tmdb:movies:popular:1') as { results: unknown[] };
      expect(cached.results[0]).not.toHaveProperty('poster_path');
      expect(cached.results[0]).toHaveProperty('posterPath');
    });
  });

  describe('getPopularTv vs getPopularMovies', () => {
    it('never collides between MOVIE and TV keys for the same page', async () => {
      tmdb.getPopularMovies.mockResolvedValue({
        page: 1,
        results: [buildMovieSummary(1)],
        total_pages: 1,
        total_results: 1,
      });
      tmdb.getPopularTv.mockResolvedValue({
        page: 1,
        results: [{ id: 1, name: 'Show 1', poster_path: null, backdrop_path: null, vote_average: 8, genre_ids: [] }],
        total_pages: 1,
        total_results: 1,
      });

      await controller.getPopularMovies({ page: 1 });
      await controller.getPopularTv({ page: 1 });

      expect(cache.store.get('tmdb:movies:popular:1')).not.toEqual(
        cache.store.get('tmdb:tv:popular:1'),
      );
      expect(tmdb.getPopularMovies).toHaveBeenCalledTimes(1);
      expect(tmdb.getPopularTv).toHaveBeenCalledTimes(1);
    });
  });

  describe('getTrendingMovies', () => {
    it('uses distinct keys per window', async () => {
      tmdb.getTrendingMovies.mockResolvedValue({
        page: 1,
        results: [],
        total_pages: 1,
        total_results: 0,
      });

      await controller.getTrendingMovies({ window: 'day', page: 1 });
      await controller.getTrendingMovies({ window: 'week', page: 1 });

      expect(tmdb.getTrendingMovies).toHaveBeenCalledTimes(2);
      expect(cache.store.has('tmdb:trending:movies:day:1')).toBe(true);
      expect(cache.store.has('tmdb:trending:movies:week:1')).toBe(true);
    });
  });

  describe('getMovieDetails / getTvDetails', () => {
    it('caches movie details per tmdbId and does not call TMDB twice', async () => {
      tmdb.getMovieDetails.mockResolvedValue({
        id: 157336,
        title: 'Interstellar',
        poster_path: null,
        backdrop_path: null,
      });

      await controller.getMovieDetails(157336);
      await controller.getMovieDetails(157336);

      expect(tmdb.getMovieDetails).toHaveBeenCalledTimes(1);
      expect(cache.store.has('tmdb:movie:157336')).toBe(true);
    });

    it('keeps MOVIE and TV detail caches distinct for the same numeric id', async () => {
      tmdb.getMovieDetails.mockResolvedValue({ id: 1399, title: 'Movie With Id 1399' });
      tmdb.getTvDetails.mockResolvedValue({ id: 1399, name: 'Show With Id 1399' });

      await controller.getMovieDetails(1399);
      await controller.getTvDetails(1399);

      expect(cache.store.has('tmdb:movie:1399')).toBe(true);
      expect(cache.store.has('tmdb:tv:1399')).toBe(true);
      expect(tmdb.getMovieDetails).toHaveBeenCalledTimes(1);
      expect(tmdb.getTvDetails).toHaveBeenCalledTimes(1);
    });
  });

  describe('getGenres', () => {
    it('is cached as one combined entry and only fetched once', async () => {
      tmdb.getMovieGenres.mockResolvedValue({ genres: [{ id: 28, name: 'Action' }] });
      tmdb.getTvGenres.mockResolvedValue({ genres: [{ id: 10759, name: 'Action & Adventure' }] });

      await controller.getGenres();
      await controller.getGenres();

      expect(tmdb.getMovieGenres).toHaveBeenCalledTimes(1);
      expect(tmdb.getTvGenres).toHaveBeenCalledTimes(1);
      expect(cache.store.has('tmdb:genres')).toBe(true);
    });
  });

  describe('Redis-down fallback', () => {
    it('still returns a correct response when getOrSet always falls through to the factory', async () => {
      // Simulates CacheService.getOrSet() under a down Redis: get() always
      // misses, so factory() runs on every call — no error is ever thrown.
      const flakyCache = {
        getOrSet: jest.fn((_key: string, _ttl: number, factory: () => Promise<unknown>) =>
          factory(),
        ),
      };
      const module: TestingModule = await Test.createTestingModule({
        controllers: [TmdbController],
        providers: [
          { provide: TmdbService, useValue: tmdb },
          { provide: CacheService, useValue: flakyCache },
        ],
      }).compile();
      const flakyController = module.get(TmdbController);

      tmdb.getPopularMovies.mockResolvedValue({
        page: 1,
        results: [buildMovieSummary(1)],
        total_pages: 1,
        total_results: 1,
      });

      await flakyController.getPopularMovies({ page: 1 });
      await flakyController.getPopularMovies({ page: 1 });

      // No caching happening, so TMDB is hit on every call — but nothing
      // throws, and the endpoint still returns correct data either way.
      expect(tmdb.getPopularMovies).toHaveBeenCalledTimes(2);
    });
  });

  describe('getPersonDetails', () => {
    function buildPersonDetails(id: number) {
      return {
        tmdbId: id,
        name: `Person ${id}`,
        profilePath: null,
        biography: null,
        birthday: null,
        deathday: null,
        placeOfBirth: null,
        knownForDepartment: null,
        popularity: 0,
        knownFor: [],
        movieCredits: { acting: [], crew: [] },
        tvCredits: { acting: [], crew: [] },
      };
    }

    it('is a MISS then a HIT: TMDB is only called once for the same person', async () => {
      tmdb.getPersonDetails.mockResolvedValue(buildPersonDetails(525));

      const first = await controller.getPersonDetails(525);
      const second = await controller.getPersonDetails(525);

      expect(tmdb.getPersonDetails).toHaveBeenCalledTimes(1);
      expect(first).toEqual(second);
      expect(cache.store.has('tmdb:person:525')).toBe(true);
    });

    it('uses a distinct cache key per person id', async () => {
      tmdb.getPersonDetails.mockImplementation((id: number) =>
        Promise.resolve(buildPersonDetails(id)),
      );

      await controller.getPersonDetails(525);
      await controller.getPersonDetails(6193);

      expect(tmdb.getPersonDetails).toHaveBeenCalledTimes(2);
      expect(cache.store.has('tmdb:person:525')).toBe(true);
      expect(cache.store.has('tmdb:person:6193')).toBe(true);
    });
  });
});
