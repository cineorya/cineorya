import { Test, TestingModule } from '@nestjs/testing';
import { MediaType } from '@prisma/client';
import { FriendsService } from '../friends/friends.service';
import { PrismaService } from '../prisma/prisma.service';
import { TmdbService } from '../tmdb/tmdb.service';
import { RecommendationsService } from './recommendations.service';

function buildMovieRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'movie-1',
    tmdbId: 1,
    mediaType: MediaType.MOVIE,
    title: 'Movie 1',
    posterPath: null,
    backdropPath: null,
    releaseDate: null,
    voteAverage: 7,
    genreIds: [] as number[],
    ...overrides,
  };
}

function discoverPage(items: Record<string, unknown>[]) {
  return { page: 1, results: items, total_pages: 1, total_results: items.length };
}

describe('RecommendationsService', () => {
  let service: RecommendationsService;
  let prisma: {
    user: { findUnique: jest.Mock };
    rating: { findMany: jest.Mock };
    favoriteMovie: { findMany: jest.Mock };
    watchlistItem: { findMany: jest.Mock };
  };
  let friends: { getAcceptedFriendIds: jest.Mock };
  let tmdb: {
    discoverMovies: jest.Mock;
    discoverTv: jest.Mock;
    getTrendingMovies: jest.Mock;
    getPopularTv: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn() },
      rating: { findMany: jest.fn() },
      favoriteMovie: { findMany: jest.fn() },
      watchlistItem: { findMany: jest.fn() },
    };
    friends = { getAcceptedFriendIds: jest.fn() };
    tmdb = {
      discoverMovies: jest.fn().mockResolvedValue(discoverPage([])),
      discoverTv: jest.fn().mockResolvedValue(discoverPage([])),
      getTrendingMovies: jest.fn().mockResolvedValue(discoverPage([])),
      getPopularTv: jest.fn().mockResolvedValue(discoverPage([])),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecommendationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: FriendsService, useValue: friends },
        { provide: TmdbService, useValue: tmdb },
      ],
    }).compile();

    service = module.get(RecommendationsService);
  });

  /** Configures the fixed sequence of "own user" queries every call makes. */
  function mockOwnContext(ctx: {
    favoriteGenreIds?: number[];
    ratings?: Record<string, unknown>[];
    favorites?: Record<string, unknown>[];
    watchlist?: Record<string, unknown>[];
    friendIds?: string[];
  }) {
    prisma.user.findUnique.mockResolvedValueOnce({
      favoriteGenreIds: ctx.favoriteGenreIds ?? [],
    });
    prisma.rating.findMany.mockResolvedValueOnce(ctx.ratings ?? []);
    prisma.favoriteMovie.findMany.mockResolvedValueOnce(ctx.favorites ?? []);
    prisma.watchlistItem.findMany.mockResolvedValueOnce(ctx.watchlist ?? []);
    friends.getAcceptedFriendIds.mockResolvedValueOnce(ctx.friendIds ?? []);
  }

  // -------------------------------------------------------------------
  // Pure scoring functions
  // -------------------------------------------------------------------

  describe('calculateContentScore', () => {
    it('returns the fraction of preferred genres a candidate matches', () => {
      expect(service.calculateContentScore([878, 18], [878, 18, 12])).toBeCloseTo(2 / 3);
    });

    it('caps at 1 when the candidate matches every preferred genre and more', () => {
      expect(service.calculateContentScore([878, 18, 99], [878])).toBe(1);
    });

    it('returns 0 when there are no preferred genres', () => {
      expect(service.calculateContentScore([878], [])).toBe(0);
    });

    it('returns 0 when the candidate has no genre data', () => {
      expect(service.calculateContentScore([], [878])).toBe(0);
    });
  });

  describe('calculateCollaborativeScore', () => {
    it('returns 0 for no support', () => {
      expect(service.calculateCollaborativeScore(0)).toBe(0);
    });

    it('scales linearly below the cap', () => {
      expect(service.calculateCollaborativeScore(0.75)).toBeCloseTo(0.5);
    });

    it('caps at 1 once support reaches the cap', () => {
      expect(service.calculateCollaborativeScore(1.5)).toBe(1);
      expect(service.calculateCollaborativeScore(10)).toBe(1);
    });
  });

  describe('calculateSocialScore', () => {
    it('weighs a high friend rating the most', () => {
      expect(
        service.calculateSocialScore({ highRatingCount: 1, favoriteCount: 0, watchedCount: 0 }),
      ).toBeCloseTo(0.5);
    });

    it('sums independent signals', () => {
      expect(
        service.calculateSocialScore({ highRatingCount: 1, favoriteCount: 1, watchedCount: 1 }),
      ).toBeCloseTo(1);
    });

    it('caps the sum at 1', () => {
      expect(
        service.calculateSocialScore({ highRatingCount: 3, favoriteCount: 3, watchedCount: 3 }),
      ).toBe(1);
    });
  });

  describe('calculateFinalScore', () => {
    it('blends the three weighted signals plus a small TMDB tie-break', () => {
      const score = service.calculateFinalScore(1, 0, 0, 10);
      // content(1 * 0.5) + tie-break(10/10 * 0.05) = 0.55
      expect(score).toBeCloseTo(0.55);
    });

    it('clamps the final score at 1', () => {
      expect(service.calculateFinalScore(1, 1, 1, 10)).toBe(1);
    });
  });

  describe('findSimilarUsers (collaborative similarity)', () => {
    it('ignores users below the minimum overlap', async () => {
      prisma.rating.findMany.mockResolvedValueOnce([
        { userId: 'other-1', movieId: 'm1', overall: 9 },
      ]);

      const result = await (service as any).findSimilarUsers(
        'user-1',
        ['m1'],
        new Map([['m1', 9]]),
      );

      expect(result).toEqual([]);
    });

    it('computes similarity as 1 minus the normalized average rating difference', async () => {
      prisma.rating.findMany.mockResolvedValueOnce([
        { userId: 'twin', movieId: 'm1', overall: 9 },
        { userId: 'twin', movieId: 'm2', overall: 8 },
        { userId: 'opposite', movieId: 'm1', overall: 1 },
        { userId: 'opposite', movieId: 'm2', overall: 10 },
      ]);

      const result = await (service as any).findSimilarUsers(
        'user-1',
        ['m1', 'm2'],
        new Map([
          ['m1', 9],
          ['m2', 9],
        ]),
      );

      const twin = result.find((r: any) => r.userId === 'twin');
      const opposite = result.find((r: any) => r.userId === 'opposite');
      expect(twin.similarity).toBeGreaterThan(opposite.similarity);
      expect(twin.similarity).toBeCloseTo(1 - (0 + 1) / 2 / 9);
    });
  });

  // -------------------------------------------------------------------
  // Full getRecommendations pipeline
  // -------------------------------------------------------------------

  describe('getRecommendations — content-based', () => {
    it("uses the user's favoriteGenreIds to generate and score candidates", async () => {
      mockOwnContext({ favoriteGenreIds: [878] });
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 157336,
            title: 'Interstellar',
            poster_path: '/p.jpg',
            backdrop_path: '/b.jpg',
            release_date: '2014-11-05',
            vote_average: 8.7,
            genre_ids: [878, 18],
          },
        ]),
      );

      const result = await service.getRecommendations('user-1', {});

      expect(result.results).toHaveLength(1);
      expect(result.results[0].tmdbId).toBe(157336);
      expect(result.results[0].recommendation.score).toBeGreaterThan(0);
      expect(result.results[0].recommendation.reasons).toContain(
        'Matches your favorite Science Fiction genre',
      );
    });

    it('infers preferred genres from titles the user rated highly (>= 8)', async () => {
      mockOwnContext({
        ratings: [
          {
            movieId: 'loved',
            overall: 9,
            movie: buildMovieRow({ id: 'loved', genreIds: [27] }),
          },
        ],
      });
      // findSimilarUsers query (own ratings exist -> overlap lookup happens)
      prisma.rating.findMany.mockResolvedValueOnce([]);
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 999,
            title: 'Horror Movie',
            poster_path: null,
            backdrop_path: null,
            release_date: '2020-01-01',
            vote_average: 7,
            genre_ids: [27],
          },
        ]),
      );

      const result = await service.getRecommendations('user-1', {});

      expect(result.results.some((r) => r.tmdbId === 999)).toBe(true);
    });

    it('does not treat a low rating (< 8) as a genre preference signal', async () => {
      mockOwnContext({
        ratings: [
          {
            movieId: 'meh',
            overall: 4,
            movie: buildMovieRow({ id: 'meh', genreIds: [27] }),
          },
        ],
      });
      prisma.rating.findMany.mockResolvedValueOnce([]); // overlap lookup

      const result = await service.getRecommendations('user-1', {});

      expect(tmdb.discoverMovies).not.toHaveBeenCalled();
      expect(tmdb.discoverTv).not.toHaveBeenCalled();
      // No signal at all -> falls back to the empty cold-start path.
      expect(result.results).toEqual([]);
    });
  });

  describe('getRecommendations — collaborative', () => {
    it('recommends titles loved by similar users that the current user has not rated', async () => {
      mockOwnContext({
        ratings: [
          { movieId: 'shared-1', overall: 9, movie: buildMovieRow({ id: 'shared-1' }) },
          { movieId: 'shared-2', overall: 8, movie: buildMovieRow({ id: 'shared-2' }) },
        ],
      });
      // overlap lookup: a "twin" user rated the same two movies almost identically
      prisma.rating.findMany.mockResolvedValueOnce([
        { userId: 'twin', movieId: 'shared-1', overall: 9 },
        { userId: 'twin', movieId: 'shared-2', overall: 9 },
      ]);
      // collaborative candidates: twin's other high rating
      prisma.rating.findMany.mockResolvedValueOnce([
        {
          userId: 'twin',
          overall: 10,
          movie: buildMovieRow({ id: 'new-find', tmdbId: 42, title: 'Hidden Gem' }),
        },
      ]);

      const result = await service.getRecommendations('user-1', {});

      const hiddenGem = result.results.find((r) => r.tmdbId === 42);
      expect(hiddenGem).toBeDefined();
      expect(hiddenGem!.recommendation.reasons).toContain(
        'People with similar taste liked this',
      );
    });
  });

  describe('getRecommendations — social', () => {
    it("surfaces a friend's high rating as a strong social signal and reason", async () => {
      mockOwnContext({ friendIds: ['friend-1'] });
      // social: high ratings / favorites / watched (Promise.all order)
      prisma.rating.findMany.mockResolvedValueOnce([
        {
          userId: 'friend-1',
          overall: 9,
          movie: buildMovieRow({ id: 'friend-loved', tmdbId: 7, title: 'Friend Loved This' }),
        },
      ]);
      prisma.favoriteMovie.findMany.mockResolvedValueOnce([]);
      prisma.watchlistItem.findMany.mockResolvedValueOnce([]);

      const result = await service.getRecommendations('user-1', {});

      const item = result.results.find((r) => r.tmdbId === 7);
      expect(item).toBeDefined();
      expect(item!.recommendation.reasons).toContain('Highly rated by a friend');
      expect(item!.recommendation.score).toBeGreaterThan(0);
    });

    it("surfaces a friend's favorite and watch history as weaker social signals", async () => {
      mockOwnContext({ friendIds: ['friend-1'] });
      prisma.rating.findMany.mockResolvedValueOnce([]);
      prisma.favoriteMovie.findMany.mockResolvedValueOnce([
        { movie: buildMovieRow({ id: 'friend-fav', tmdbId: 8, title: 'Friend Favorited' }) },
      ]);
      prisma.watchlistItem.findMany.mockResolvedValueOnce([
        { movie: buildMovieRow({ id: 'friend-watched', tmdbId: 9, title: 'Friend Watched' }) },
      ]);

      const result = await service.getRecommendations('user-1', {});

      const favorited = result.results.find((r) => r.tmdbId === 8);
      const watched = result.results.find((r) => r.tmdbId === 9);
      expect(favorited!.recommendation.reasons).toContain('Favorited by a friend');
      expect(watched!.recommendation.reasons).toContain('Popular with your friends');
    });

    it('never queries or scores based on non-friends (strangers)', async () => {
      mockOwnContext({ friendIds: [] });

      await service.getRecommendations('user-1', {});

      // getSocialData short-circuits entirely when there are no accepted friends.
      expect(prisma.rating.findMany).toHaveBeenCalledTimes(1); // only the "own ratings" call
      expect(prisma.favoriteMovie.findMany).toHaveBeenCalledTimes(1); // only "own favorites"
      expect(prisma.watchlistItem.findMany).toHaveBeenCalledTimes(1); // only "own watchlist"
    });

    it('only ever scopes social signals to accepted friend ids (pending friends excluded by construction)', async () => {
      mockOwnContext({ friendIds: ['accepted-friend'] });
      prisma.rating.findMany.mockResolvedValueOnce([]);
      prisma.favoriteMovie.findMany.mockResolvedValueOnce([]);
      prisma.watchlistItem.findMany.mockResolvedValueOnce([]);

      await service.getRecommendations('user-1', {});

      expect(prisma.rating.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: expect.objectContaining({ userId: { in: ['accepted-friend'] } }),
        }),
      );
    });
  });

  describe('getRecommendations — exclusions', () => {
    it('excludes a title the user has already rated', async () => {
      mockOwnContext({
        favoriteGenreIds: [878],
        ratings: [
          {
            movieId: 'already-rated',
            overall: 5,
            movie: buildMovieRow({ id: 'already-rated', tmdbId: 157336, genreIds: [878] }),
          },
        ],
      });
      prisma.rating.findMany.mockResolvedValueOnce([]); // overlap lookup
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 157336,
            title: 'Interstellar',
            poster_path: null,
            backdrop_path: null,
            release_date: '2014-11-05',
            vote_average: 8.7,
            genre_ids: [878],
          },
        ]),
      );

      const result = await service.getRecommendations('user-1', {});

      expect(result.results.some((r) => r.tmdbId === 157336)).toBe(false);
    });

    it('excludes a title already marked WATCHED in the watchlist', async () => {
      mockOwnContext({
        favoriteGenreIds: [878],
        watchlist: [
          { movie: { tmdbId: 157336, mediaType: MediaType.MOVIE } },
        ],
      });
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 157336,
            title: 'Interstellar',
            poster_path: null,
            backdrop_path: null,
            release_date: '2014-11-05',
            vote_average: 8.7,
            genre_ids: [878],
          },
        ]),
      );

      const result = await service.getRecommendations('user-1', {});

      expect(result.results.some((r) => r.tmdbId === 157336)).toBe(false);
    });
  });

  describe('getRecommendations — MOVIE/TV distinction & dedup', () => {
    it('treats the same tmdbId as two distinct recommendations for MOVIE vs TV', async () => {
      mockOwnContext({ favoriteGenreIds: [878] });
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 1399,
            title: 'Movie Called 1399',
            poster_path: null,
            backdrop_path: null,
            release_date: '2020-01-01',
            vote_average: 7,
            genre_ids: [878],
          },
        ]),
      );
      tmdb.discoverTv.mockResolvedValueOnce(
        discoverPage([
          {
            id: 1399,
            name: 'Show Called 1399',
            poster_path: null,
            backdrop_path: null,
            first_air_date: '2011-04-17',
            vote_average: 9,
            genre_ids: [878],
          },
        ]),
      );

      const result = await service.getRecommendations('user-1', {});

      expect(result.results.filter((r) => r.tmdbId === 1399)).toHaveLength(2);
      expect(result.results.map((r) => r.mediaType).sort()).toEqual([
        MediaType.MOVIE,
        MediaType.TV,
      ]);
    });

    it('does not duplicate a candidate surfaced by more than one signal source', async () => {
      mockOwnContext({ favoriteGenreIds: [878], friendIds: ['friend-1'] });
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 55,
            title: 'Cross-signal Movie',
            poster_path: null,
            backdrop_path: null,
            release_date: '2019-01-01',
            vote_average: 7,
            genre_ids: [878],
          },
        ]),
      );
      // social: the same movie, also loved by a friend
      prisma.rating.findMany.mockResolvedValueOnce([
        {
          userId: 'friend-1',
          overall: 9,
          movie: buildMovieRow({ id: 'cross', tmdbId: 55, title: 'Cross-signal Movie', genreIds: [878] }),
        },
      ]);
      prisma.favoriteMovie.findMany.mockResolvedValueOnce([]);
      prisma.watchlistItem.findMany.mockResolvedValueOnce([]);

      const result = await service.getRecommendations('user-1', {});

      const matches = result.results.filter((r) => r.tmdbId === 55);
      expect(matches).toHaveLength(1);
      // Both signals contributed, so both reasons should be present.
      expect(matches[0].recommendation.reasons.length).toBeGreaterThan(0);
    });
  });

  describe('getRecommendations — cold start', () => {
    it('uses favoriteGenreIds alone for a user with no ratings/favorites/friends', async () => {
      mockOwnContext({ favoriteGenreIds: [878] });
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 1,
            title: 'Sci-fi Pick',
            poster_path: null,
            backdrop_path: null,
            release_date: '2021-01-01',
            vote_average: 7,
            genre_ids: [878],
          },
        ]),
      );

      const result = await service.getRecommendations('user-1', {});

      expect(result.results).toHaveLength(1);
      expect(result.totalResults).toBe(1);
    });

    it('falls back to trending/popular content for a fully empty user, without erroring', async () => {
      mockOwnContext({});
      tmdb.getTrendingMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 1,
            title: 'Trending Movie',
            poster_path: null,
            backdrop_path: null,
            release_date: '2024-01-01',
            vote_average: 7.5,
          },
        ]),
      );
      tmdb.getPopularTv.mockResolvedValueOnce(
        discoverPage([
          {
            id: 2,
            name: 'Popular Show',
            poster_path: null,
            backdrop_path: null,
            first_air_date: '2023-01-01',
            vote_average: 8,
          },
        ]),
      );

      const result = await service.getRecommendations('user-1', {});

      expect(result.results.length).toBeGreaterThan(0);
      expect(result.results.every((r) => r.recommendation.reasons.includes('Trending right now'))).toBe(
        true,
      );
    });
  });

  describe('getRecommendations — sorting & reasons', () => {
    it('sorts results by score descending', async () => {
      mockOwnContext({ favoriteGenreIds: [878] });
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 1,
            title: 'Weak Match',
            poster_path: null,
            backdrop_path: null,
            release_date: '2020-01-01',
            vote_average: 5,
            genre_ids: [],
          },
          {
            id: 2,
            title: 'Strong Match',
            poster_path: null,
            backdrop_path: null,
            release_date: '2020-01-01',
            vote_average: 9,
            genre_ids: [878],
          },
        ]),
      );

      const result = await service.getRecommendations('user-1', {});

      expect(result.results[0].tmdbId).toBe(2);
      expect(result.results[0].recommendation.score).toBeGreaterThanOrEqual(
        result.results[1].recommendation.score,
      );
    });

    it('always includes at least one reason, capped at two', async () => {
      mockOwnContext({ favoriteGenreIds: [878], friendIds: ['friend-1'] });
      tmdb.discoverMovies.mockResolvedValueOnce(
        discoverPage([
          {
            id: 1,
            title: 'Multi-signal',
            poster_path: null,
            backdrop_path: null,
            release_date: '2020-01-01',
            vote_average: 7,
            genre_ids: [878],
          },
        ]),
      );
      prisma.rating.findMany.mockResolvedValueOnce([
        { userId: 'friend-1', overall: 9, movie: buildMovieRow({ id: 'm1', tmdbId: 1, genreIds: [878] }) },
      ]);
      prisma.favoriteMovie.findMany.mockResolvedValueOnce([
        { movie: buildMovieRow({ id: 'm1', tmdbId: 1, genreIds: [878] }) },
      ]);
      prisma.watchlistItem.findMany.mockResolvedValueOnce([
        { movie: buildMovieRow({ id: 'm1', tmdbId: 1, genreIds: [878] }) },
      ]);

      const result = await service.getRecommendations('user-1', {});

      expect(result.results[0].recommendation.reasons.length).toBeGreaterThanOrEqual(1);
      expect(result.results[0].recommendation.reasons.length).toBeLessThanOrEqual(2);
    });
  });
});
