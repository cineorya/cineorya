import { MediaType, Role } from '@prisma/client';

export interface MyProfileResponse {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  favoriteGenreIds: number[];
  createdAt: Date;
}

export interface FavoriteMovieCard {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  releaseDate: Date | null;
}

export interface ProfileStats {
  ratingsCount: number;
  averageRating: number;
  watchedCount: number;
  watchingCount: number;
  plannedCount: number;
  favoriteMoviesCount: number;
}

export interface RecentRatingEntry {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  overall: number;
  review: string | null;
  containsSpoiler: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RecentlyWatchedEntry {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  updatedAt: Date;
}

export interface UserSearchResult {
  username: string;
  avatarUrl: string | null;
  favoriteGenreIds: number[];
}

export interface PublicProfileResponse {
  user: {
    username: string;
    avatarUrl: string | null;
    favoriteGenreIds: number[];
    createdAt: Date;
  };
  stats: ProfileStats;
  favoriteMovies: FavoriteMovieCard[];
  recentRatings: RecentRatingEntry[];
  recentlyWatched: RecentlyWatchedEntry[];
}
