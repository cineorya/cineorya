import { MediaType } from '@prisma/client';

export interface RecommendationItem {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  rating: number;
  recommendation: {
    score: number;
    reasons: string[];
  };
}

export interface PaginatedRecommendations {
  page: number;
  totalPages: number;
  totalResults: number;
  results: RecommendationItem[];
}

/** A title under consideration, merged from one or more signal sources. */
export interface Candidate {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  voteAverage: number;
  genreIds: number[];
}

/** Friend-driven signal counts accumulated for a single candidate. */
export interface SocialSignal {
  highRatingCount: number;
  favoriteCount: number;
  watchedCount: number;
}

export function emptySocialSignal(): SocialSignal {
  return { highRatingCount: 0, favoriteCount: 0, watchedCount: 0 };
}
