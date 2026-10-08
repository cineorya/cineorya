import { Role } from './auth';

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
  createdAt: string;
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
    createdAt: string;
  };
  stats: {
    ratingsCount: number;
    watchlistCount: number;
    favoritesCount: number;
  };
  recentRatings: {
    tmdbId: number;
    mediaType: 'MOVIE' | 'TV';
    title: string;
    posterPath: string | null;
    overall: number;
    review: string | null;
    createdAt: string;
  }[];
}

export interface AdminReview {
  ratingId: string;
  review: string | null;
  overall: number;
  createdAt: string;
  user: { username: string; avatarUrl: string | null };
  title: {
    tmdbId: number;
    mediaType: 'MOVIE' | 'TV';
    title: string;
    posterPath: string | null;
  };
}

export interface AdminTitle {
  id: string;
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  voteAverage: number | null;
  genreIds: number[];
  createdAt: string;
  ratingsCount: number;
  watchlistCount: number;
  favoritesCount: number;
}

export interface UpdateTitleInput {
  title?: string;
  originalTitle?: string;
  overview?: string;
  posterPath?: string;
  backdropPath?: string;
  releaseDate?: string;
}

export interface PaginatedAdmin<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}
