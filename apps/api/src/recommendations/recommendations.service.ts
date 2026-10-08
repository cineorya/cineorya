import { Injectable, Logger } from '@nestjs/common';
import { MediaType, WatchStatus } from '@prisma/client';
import { FriendsService } from '../friends/friends.service';
import { PrismaService } from '../prisma/prisma.service';
import { TmdbService } from '../tmdb/tmdb.service';
import {
  TmdbMovieSummary,
  TmdbTvSummary,
} from '../tmdb/types/tmdb-raw.types';
import { RecommendationsQueryDto } from './dto/recommendations-query.dto';
import { TMDB_GENRE_NAMES } from './genre-names';
import {
  Candidate,
  emptySocialSignal,
  PaginatedRecommendations,
  RecommendationItem,
  SocialSignal,
} from './types';

// ---------------------------------------------------------------------------
// Tunable constants. Every "magic number" the algorithm uses lives here, in
// one place, so the whole scoring strategy can be explained (and adjusted)
// without hunting through the service.
// ---------------------------------------------------------------------------

/** How the three signal groups combine into the final 0..1 score. They sum
 * to 1.0 so the weighted part of the score never exceeds 1 on its own;
 * content gets the most weight because it is the only signal guaranteed to
 * exist for every user (via favoriteGenreIds), collaborative and social are
 * progressively more "bonus" signals that depend on other users' data. */
const SCORE_WEIGHTS = {
  content: 0.5,
  collaborative: 0.3,
  social: 0.2,
};

/** TMDB's own community rating only ever nudges the score, never drives it —
 * capped contribution of 0.05 keeps a universally-popular-but-irrelevant
 * title from outranking a genuinely personalized match. */
const TMDB_RATING_TIE_BREAK_WEIGHT = 0.05;

/** A rating this high or above counts as "the user loved this", both for
 * inferring their favorite genres and for friends' ratings as a social
 * signal. */
const STRONG_RATING_THRESHOLD = 8;

/** How many of the user's top (weighted) genres feed into TMDB discover
 * candidate generation and content scoring. Kept small deliberately — this
 * is "ask TMDB for a few of their favorite genres", not "download the
 * catalog". */
const MAX_PREFERRED_GENRES = 3;

/** Two users must have rated at least this many of the same titles before
 * we trust any computed similarity between them — a single shared rating
 * is too little evidence either way. */
const MIN_RATING_OVERLAP = 2;

/** Rating scale is 1..10, so 9 is the largest possible disagreement between
 * two ratings; used to normalize the average difference into a 0..1
 * similarity. */
const MAX_RATING_DIFF = 9;

/** Only look at the N most similar users when sourcing collaborative
 * candidates, to keep the follow-up query bounded. */
const MAX_SIMILAR_USERS = 10;

/** Total similarity "support" (sum of similarities of similar users who
 * rated a candidate highly) needed to reach a collaborative score of 1.0.
 * e.g. one near-identical-taste user (similarity ~1) plus one moderately
 * similar user (~0.5) is already enough. */
const COLLABORATIVE_SUPPORT_CAP = 1.5;

/** Per-signal weights for the social score — a friend's high rating speaks
 * loudest, favoriting is a secondary signal, and simply having watched it
 * (without rating/favoriting) is the weakest signal. Summed contributions
 * are capped at 1.0. */
const SOCIAL_SIGNAL_WEIGHTS = {
  highRating: 0.5,
  favorite: 0.3,
  watched: 0.2,
};

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

function candidateKey(tmdbId: number, mediaType: MediaType): string {
  return `${mediaType}:${tmdbId}`;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function movieSummaryToCandidate(item: TmdbMovieSummary): Candidate {
  return {
    tmdbId: item.id,
    mediaType: MediaType.MOVIE,
    title: item.title,
    posterPath: item.poster_path
      ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
      : null,
    backdropPath: item.backdrop_path
      ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}`
      : null,
    releaseDate: item.release_date ?? null,
    voteAverage: item.vote_average ?? 0,
    genreIds: item.genre_ids ?? [],
  };
}

function tvSummaryToCandidate(item: TmdbTvSummary): Candidate {
  return {
    tmdbId: item.id,
    mediaType: MediaType.TV,
    title: item.name,
    posterPath: item.poster_path
      ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
      : null,
    backdropPath: item.backdrop_path
      ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}`
      : null,
    releaseDate: item.first_air_date ?? null,
    voteAverage: item.vote_average ?? 0,
    genreIds: item.genre_ids ?? [],
  };
}

function movieRowToCandidate(movie: {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: Date | null;
  voteAverage: number | null;
  genreIds: number[];
}): Candidate {
  return {
    tmdbId: movie.tmdbId,
    mediaType: movie.mediaType,
    title: movie.title,
    posterPath: movie.posterPath,
    backdropPath: movie.backdropPath,
    releaseDate: movie.releaseDate ? movie.releaseDate.toISOString() : null,
    voteAverage: movie.voteAverage ?? 0,
    genreIds: movie.genreIds,
  };
}

interface UserContext {
  excludedKeys: Set<string>;
  preferredGenreIds: number[];
  ratedMovieIds: string[];
  myRatingsByMovieId: Map<string, number>;
  friendIds: string[];
}

interface SimilarUser {
  userId: string;
  similarity: number;
}

/**
 * Hybrid, ML-free recommendation engine: three independently-explainable
 * signals (content / collaborative / social) are computed per candidate
 * title and combined into one score. See calculateContentScore /
 * calculateCollaborativeScore / calculateSocialScore / calculateFinalScore
 * below for the actual math — everything above them is just data loading.
 */
@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly friends: FriendsService,
    private readonly tmdb: TmdbService,
  ) {}

  async getRecommendations(
    userId: string,
    query: RecommendationsQueryDto,
  ): Promise<PaginatedRecommendations> {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const mediaTypeFilter = query.mediaType;

    const context = await this.loadUserContext(userId);

    const candidates = new Map<string, Candidate>();
    const collaborativeSupport = new Map<string, number>();
    const socialSignals = new Map<string, SocialSignal>();

    const addCandidate = (candidate: Candidate): string => {
      const key = candidateKey(candidate.tmdbId, candidate.mediaType);
      if (!candidates.has(key)) {
        candidates.set(key, candidate);
      }
      return key;
    };

    // --- A. Content-based candidates --------------------------------------
    const contentCandidates = await this.getContentCandidates(
      context.preferredGenreIds,
      mediaTypeFilter,
    );
    for (const candidate of contentCandidates) {
      addCandidate(candidate);
    }

    // --- B. Collaborative candidates ---------------------------------------
    const similarUsers = await this.findSimilarUsers(
      userId,
      context.ratedMovieIds,
      context.myRatingsByMovieId,
    );
    const collaborativeRows = await this.getCollaborativeCandidates(
      similarUsers,
      mediaTypeFilter,
    );
    for (const { candidate, similarity } of collaborativeRows) {
      const key = addCandidate(candidate);
      collaborativeSupport.set(
        key,
        (collaborativeSupport.get(key) ?? 0) + similarity,
      );
    }

    // --- C. Social candidates -----------------------------------------------
    const social = await this.getSocialData(context.friendIds, mediaTypeFilter);
    for (const row of social.highRatings) {
      const key = addCandidate(movieRowToCandidate(row.movie));
      const signal = socialSignals.get(key) ?? emptySocialSignal();
      signal.highRatingCount += 1;
      socialSignals.set(key, signal);
    }
    for (const row of social.favorites) {
      const key = addCandidate(movieRowToCandidate(row.movie));
      const signal = socialSignals.get(key) ?? emptySocialSignal();
      signal.favoriteCount += 1;
      socialSignals.set(key, signal);
    }
    for (const row of social.watched) {
      const key = addCandidate(movieRowToCandidate(row.movie));
      const signal = socialSignals.get(key) ?? emptySocialSignal();
      signal.watchedCount += 1;
      socialSignals.set(key, signal);
    }

    // --- Exclusions: never recommend what the user already engaged with ---
    for (const key of context.excludedKeys) {
      candidates.delete(key);
    }

    let items: RecommendationItem[] = Array.from(candidates.entries()).map(
      ([key, candidate]) =>
        this.buildRecommendationItem(
          candidate,
          context.preferredGenreIds,
          collaborativeSupport.get(key) ?? 0,
          socialSignals.get(key) ?? emptySocialSignal(),
        ),
    );

    // --- Cold start: no personalized signal produced anything usable ------
    if (items.length === 0) {
      items = await this.getColdStartFallback(mediaTypeFilter, context.excludedKeys);
    }

    items.sort(
      (a, b) =>
        b.recommendation.score - a.recommendation.score ||
        b.rating - a.rating ||
        a.title.localeCompare(b.title),
    );

    return this.paginate(items, page, limit);
  }

  // ---------------------------------------------------------------------
  // Scoring — the four functions the whole algorithm boils down to.
  // ---------------------------------------------------------------------

  /** Fraction of the user's preferred genres this candidate matches,
   * capped at 1. A candidate matching all of the user's top genres scores
   * 1.0; one matching none of them scores 0. */
  calculateContentScore(
    candidateGenreIds: number[],
    preferredGenreIds: number[],
  ): number {
    if (preferredGenreIds.length === 0 || candidateGenreIds.length === 0) {
      return 0;
    }
    const preferred = new Set(preferredGenreIds);
    const matches = candidateGenreIds.filter((id) => preferred.has(id)).length;
    return Math.min(1, matches / preferredGenreIds.length);
  }

  /** Total similarity "support" behind a candidate (summed across similar
   * users who rated it highly), normalized by COLLABORATIVE_SUPPORT_CAP. */
  calculateCollaborativeScore(support: number): number {
    if (support <= 0) {
      return 0;
    }
    return Math.min(1, support / COLLABORATIVE_SUPPORT_CAP);
  }

  /** Weighted sum of friend signals (high rating > favorite > watched),
   * capped at 1. */
  calculateSocialScore(signal: SocialSignal): number {
    const raw =
      signal.highRatingCount * SOCIAL_SIGNAL_WEIGHTS.highRating +
      signal.favoriteCount * SOCIAL_SIGNAL_WEIGHTS.favorite +
      signal.watchedCount * SOCIAL_SIGNAL_WEIGHTS.watched;
    return Math.min(1, raw);
  }

  /** Weighted blend of the three signals, plus a small TMDB-rating
   * tie-breaker, clamped to [0, 1]. */
  calculateFinalScore(
    contentScore: number,
    collaborativeScore: number,
    socialScore: number,
    voteAverage: number,
  ): number {
    const weighted =
      contentScore * SCORE_WEIGHTS.content +
      collaborativeScore * SCORE_WEIGHTS.collaborative +
      socialScore * SCORE_WEIGHTS.social;
    const tieBreak = (voteAverage / 10) * TMDB_RATING_TIE_BREAK_WEIGHT;
    return Math.min(1, weighted + tieBreak);
  }

  private buildRecommendationItem(
    candidate: Candidate,
    preferredGenreIds: number[],
    collaborativeSupport: number,
    social: SocialSignal,
  ): RecommendationItem {
    const contentScore = this.calculateContentScore(
      candidate.genreIds,
      preferredGenreIds,
    );
    const collaborativeScore = this.calculateCollaborativeScore(
      collaborativeSupport,
    );
    const socialScore = this.calculateSocialScore(social);
    const score = this.calculateFinalScore(
      contentScore,
      collaborativeScore,
      socialScore,
      candidate.voteAverage,
    );

    const matchedGenreId = preferredGenreIds.find((id) =>
      candidate.genreIds.includes(id),
    );
    const matchedGenreName =
      matchedGenreId !== undefined ? TMDB_GENRE_NAMES[matchedGenreId] : undefined;

    const reasons = buildReasons({
      matchedGenreName,
      highRatingFriendCount: social.highRatingCount,
      collaborativeScore,
      favoriteFriendCount: social.favoriteCount,
      watchedFriendCount: social.watchedCount,
    });

    return {
      tmdbId: candidate.tmdbId,
      mediaType: candidate.mediaType,
      title: candidate.title,
      posterPath: candidate.posterPath,
      backdropPath: candidate.backdropPath,
      releaseDate: candidate.releaseDate,
      rating: round1(candidate.voteAverage),
      recommendation: { score: round2(score), reasons },
    };
  }

  // ---------------------------------------------------------------------
  // Candidate generation
  // ---------------------------------------------------------------------

  /** Loads everything about the current user needed to personalize: their
   * favorite genres (explicit + inferred from loved ratings/favorites),
   * what to exclude, and their accepted friends — in a small, fixed number
   * of queries, run in parallel. */
  private async loadUserContext(userId: string): Promise<UserContext> {
    const [user, ratings, favorites, watchlistItems, friendIds] =
      await Promise.all([
        this.prisma.user.findUnique({
          where: { id: userId },
          select: { favoriteGenreIds: true },
        }),
        this.prisma.rating.findMany({
          where: { userId },
          include: { movie: true },
        }),
        this.prisma.favoriteMovie.findMany({
          where: { userId },
          include: { movie: true },
        }),
        this.prisma.watchlistItem.findMany({
          where: { userId },
          select: {
            movie: { select: { tmdbId: true, mediaType: true } },
          },
        }),
        this.friends.getAcceptedFriendIds(userId),
      ]);

    // Exclude anything the user already rated, favorited, or has in their
    // watchlist in any status (PLANNED/WATCHING/WATCHED) — recommending a
    // title the user already decided to track adds no value.
    const excludedKeys = new Set<string>();
    for (const rating of ratings) {
      excludedKeys.add(candidateKey(rating.movie.tmdbId, rating.movie.mediaType));
    }
    for (const favorite of favorites) {
      excludedKeys.add(
        candidateKey(favorite.movie.tmdbId, favorite.movie.mediaType),
      );
    }
    for (const item of watchlistItems) {
      excludedKeys.add(
        candidateKey(item.movie.tmdbId, item.movie.mediaType),
      );
    }

    // Preferred genres = explicit favoriteGenreIds + genres of anything the
    // user loved (rating >= STRONG_RATING_THRESHOLD, or favorited), each
    // occurrence bumping that genre's weight by one.
    const genreWeights = new Map<number, number>();
    const bump = (genreId: number) =>
      genreWeights.set(genreId, (genreWeights.get(genreId) ?? 0) + 1);

    for (const genreId of user?.favoriteGenreIds ?? []) {
      bump(genreId);
    }
    for (const rating of ratings) {
      if (rating.overall >= STRONG_RATING_THRESHOLD) {
        for (const genreId of rating.movie.genreIds) {
          bump(genreId);
        }
      }
    }
    for (const favorite of favorites) {
      for (const genreId of favorite.movie.genreIds) {
        bump(genreId);
      }
    }

    const preferredGenreIds = Array.from(genreWeights.entries())
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, MAX_PREFERRED_GENRES)
      .map(([genreId]) => genreId);

    return {
      excludedKeys,
      preferredGenreIds,
      ratedMovieIds: ratings.map((r) => r.movieId),
      myRatingsByMovieId: new Map(ratings.map((r) => [r.movieId, r.overall])),
      friendIds,
    };
  }

  /** Content-based candidates: a handful of TMDB discover calls against the
   * user's top preferred genres — never the whole catalog. */
  private async getContentCandidates(
    preferredGenreIds: number[],
    mediaTypeFilter?: MediaType,
  ): Promise<Candidate[]> {
    if (preferredGenreIds.length === 0) {
      return [];
    }

    const mediaTypes: MediaType[] = mediaTypeFilter
      ? [mediaTypeFilter]
      : [MediaType.MOVIE, MediaType.TV];

    const requests = preferredGenreIds.flatMap((genre) =>
      mediaTypes.map((mediaType) =>
        (mediaType === MediaType.TV
          ? this.tmdb.discoverTv({ page: 1, genre })
          : this.tmdb.discoverMovies({ page: 1, genre })
        )
          .then((raw) =>
            mediaType === MediaType.TV
              ? raw.results.map((item) =>
                  tvSummaryToCandidate(item as TmdbTvSummary),
                )
              : raw.results.map((item) =>
                  movieSummaryToCandidate(item as TmdbMovieSummary),
                ),
          )
          .catch((error: Error) => {
            this.logger.warn(
              `TMDB discover failed for genre ${genre}/${mediaType}: ${error.message}`,
            );
            return [] as Candidate[];
          }),
      ),
    );

    const settled = await Promise.all(requests);
    return settled.flat();
  }

  /** Finds other users who rated the same titles as the current user, and
   * how closely their ratings track the user's own (similarity = 1 means
   * identical taste on every shared title, 0 means maximally opposed). */
  private async findSimilarUsers(
    userId: string,
    ratedMovieIds: string[],
    myRatingsByMovieId: Map<string, number>,
  ): Promise<SimilarUser[]> {
    if (ratedMovieIds.length === 0) {
      return [];
    }

    const overlapping = await this.prisma.rating.findMany({
      where: { movieId: { in: ratedMovieIds }, userId: { not: userId } },
      select: { userId: true, movieId: true, overall: true },
    });

    const byUser = new Map<string, { diffSum: number; count: number }>();
    for (const row of overlapping) {
      const mine = myRatingsByMovieId.get(row.movieId);
      if (mine === undefined) {
        continue;
      }
      const entry = byUser.get(row.userId) ?? { diffSum: 0, count: 0 };
      entry.diffSum += Math.abs(mine - row.overall);
      entry.count += 1;
      byUser.set(row.userId, entry);
    }

    const similarUsers: SimilarUser[] = [];
    for (const [otherUserId, { diffSum, count }] of byUser) {
      if (count < MIN_RATING_OVERLAP) {
        continue;
      }
      const avgDiff = diffSum / count;
      const similarity = Math.max(0, 1 - avgDiff / MAX_RATING_DIFF);
      similarUsers.push({ userId: otherUserId, similarity });
    }

    similarUsers.sort((a, b) => b.similarity - a.similarity);
    return similarUsers.slice(0, MAX_SIMILAR_USERS);
  }

  /** Titles similar users rated highly that the current user hasn't rated
   * yet — the actual "people like you also loved" signal. Sourced entirely
   * from local data, no TMDB calls. */
  private async getCollaborativeCandidates(
    similarUsers: SimilarUser[],
    mediaTypeFilter?: MediaType,
  ): Promise<{ candidate: Candidate; similarity: number }[]> {
    if (similarUsers.length === 0) {
      return [];
    }

    const similarityByUserId = new Map(
      similarUsers.map((u) => [u.userId, u.similarity]),
    );

    const ratings = await this.prisma.rating.findMany({
      where: {
        userId: { in: Array.from(similarityByUserId.keys()) },
        overall: { gte: STRONG_RATING_THRESHOLD },
        ...(mediaTypeFilter ? { movie: { mediaType: mediaTypeFilter } } : {}),
      },
      include: { movie: true },
    });

    return ratings.map((rating) => ({
      candidate: movieRowToCandidate(rating.movie),
      similarity: similarityByUserId.get(rating.userId) ?? 0,
    }));
  }

  /** Friends' (ACCEPTED only) ratings/favorites/watch history — the real
   * Rating/FavoriteMovie/WatchlistItem rows, never the Activity log. */
  private async getSocialData(friendIds: string[], mediaTypeFilter?: MediaType) {
    if (friendIds.length === 0) {
      return { highRatings: [], favorites: [], watched: [] };
    }

    const mediaWhere = mediaTypeFilter
      ? { movie: { mediaType: mediaTypeFilter } }
      : {};

    const [highRatings, favorites, watched] = await Promise.all([
      this.prisma.rating.findMany({
        where: {
          userId: { in: friendIds },
          overall: { gte: STRONG_RATING_THRESHOLD },
          ...mediaWhere,
        },
        include: { movie: true },
      }),
      this.prisma.favoriteMovie.findMany({
        where: { userId: { in: friendIds }, ...mediaWhere },
        include: { movie: true },
      }),
      this.prisma.watchlistItem.findMany({
        where: {
          userId: { in: friendIds },
          status: WatchStatus.WATCHED,
          ...mediaWhere,
        },
        include: { movie: true },
      }),
    ]);

    return { highRatings, favorites, watched };
  }

  /** Cold start: the normal pipeline produced nothing usable (brand new
   * user with no ratings, no favorites, no friends, and no favoriteGenreIds
   * — or an existing user who has already engaged with everything their
   * signals would have surfaced). Falls back to TMDB trending/popular so the
   * endpoint never errors out for lack of personal history. */
  private async getColdStartFallback(
    mediaTypeFilter: MediaType | undefined,
    excludedKeys: Set<string>,
  ): Promise<RecommendationItem[]> {
    const pulled: Candidate[] = [];
    try {
      if (!mediaTypeFilter || mediaTypeFilter === MediaType.MOVIE) {
        const trending = await this.tmdb.getTrendingMovies('day', 1);
        pulled.push(...trending.results.map(movieSummaryToCandidate));
      }
      if (!mediaTypeFilter || mediaTypeFilter === MediaType.TV) {
        const popularTv = await this.tmdb.getPopularTv(1);
        pulled.push(...popularTv.results.map(tvSummaryToCandidate));
      }
    } catch (error) {
      this.logger.warn(
        `Cold start fallback failed to reach TMDB: ${(error as Error).message}`,
      );
    }

    const unique = new Map<string, Candidate>();
    for (const candidate of pulled) {
      const key = candidateKey(candidate.tmdbId, candidate.mediaType);
      if (!unique.has(key) && !excludedKeys.has(key)) {
        unique.set(key, candidate);
      }
    }

    return Array.from(unique.values()).map((candidate) => ({
      tmdbId: candidate.tmdbId,
      mediaType: candidate.mediaType,
      title: candidate.title,
      posterPath: candidate.posterPath,
      backdropPath: candidate.backdropPath,
      releaseDate: candidate.releaseDate,
      rating: round1(candidate.voteAverage),
      recommendation: {
        score: round2(candidate.voteAverage / 10),
        reasons: ['Trending right now'],
      },
    }));
  }

  private paginate(
    items: RecommendationItem[],
    page: number,
    limit: number,
  ): PaginatedRecommendations {
    const skip = (page - 1) * limit;
    const totalResults = items.length;
    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / limit)),
      totalResults,
      results: items.slice(skip, skip + limit),
    };
  }
}

function buildReasons(ctx: {
  matchedGenreName?: string;
  highRatingFriendCount: number;
  collaborativeScore: number;
  favoriteFriendCount: number;
  watchedFriendCount: number;
}): string[] {
  const reasons: string[] = [];

  if (ctx.matchedGenreName) {
    reasons.push(`Matches your favorite ${ctx.matchedGenreName} genre`);
  }
  if (ctx.highRatingFriendCount > 0) {
    reasons.push(
      ctx.highRatingFriendCount === 1
        ? 'Highly rated by a friend'
        : `Highly rated by ${ctx.highRatingFriendCount} friends`,
    );
  }
  if (reasons.length < 2 && ctx.collaborativeScore > 0) {
    reasons.push('People with similar taste liked this');
  }
  if (reasons.length < 2 && ctx.favoriteFriendCount > 0) {
    reasons.push(
      ctx.favoriteFriendCount === 1
        ? 'Favorited by a friend'
        : `Favorited by ${ctx.favoriteFriendCount} friends`,
    );
  }
  if (reasons.length < 2 && ctx.watchedFriendCount > 0) {
    reasons.push('Popular with your friends');
  }
  if (reasons.length === 0) {
    reasons.push('Popular right now');
  }

  return reasons.slice(0, 2);
}
