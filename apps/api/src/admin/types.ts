import {
  MediaType,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  Role,
} from '@prisma/client';

export interface AdminStats {
  usersCount: number;
  moviesCount: number;
  tvShowsCount: number;
  ratingsCount: number;
  reviewsCount: number;
  watchlistItemsCount: number;
  friendshipsCount: number;
  newUsersLast7Days: number;
  ratingsLast7Days: number;
}

export interface AdminUserSummary {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  role: Role;
  createdAt: Date;
  ratingsCount: number;
  watchlistCount: number;
}

export interface AdminUserDetail {
  user: {
    id: string;
    username: string;
    email: string;
    avatarUrl: string | null;
    role: Role;
    createdAt: Date;
  };
  stats: {
    ratingsCount: number;
    watchlistCount: number;
    favoritesCount: number;
  };
  recentRatings: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    posterPath: string | null;
    overall: number;
    review: string | null;
    createdAt: Date;
  }[];
}

export interface AdminReviewSummary {
  ratingId: string;
  review: string | null;
  overall: number;
  createdAt: Date;
  user: { username: string; avatarUrl: string | null };
  title: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    posterPath: string | null;
  };
}

export interface AdminTitleSummary {
  id: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  releaseDate: Date | null;
  voteAverage: number | null;
  genreIds: number[];
  createdAt: Date;
  ratingsCount: number;
  watchlistCount: number;
  favoritesCount: number;
}

export interface AdminReportSummary {
  id: string;
  targetType: ReportTargetType;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  createdAt: Date;
  reporter: { username: string };
  reportedReview: {
    ratingId: string;
    review: string | null;
    author: string;
  } | null;
  reportedUser: { username: string } | null;
}

export interface PaginatedAdminResult<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}
