export interface MyProfile {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: 'USER' | 'ADMIN';
  favoriteGenreIds: number[];
  createdAt: string;
}

export interface UpdateProfileInput {
  username?: string;
  avatarUrl?: string;
  favoriteGenreIds?: number[];
}

export interface FavoriteMovieCard {
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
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
  mediaType: 'MOVIE' | 'TV';
  title: string;
  posterPath: string | null;
  overall: number;
  review: string | null;
  containsSpoiler: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecentlyWatchedEntry {
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  title: string;
  posterPath: string | null;
  updatedAt: string;
}

export interface PublicProfile {
  user: {
    username: string;
    avatarUrl: string | null;
    favoriteGenreIds: number[];
    createdAt: string;
  };
  stats: ProfileStats;
  favoriteMovies: FavoriteMovieCard[];
  recentRatings: RecentRatingEntry[];
  recentlyWatched: RecentlyWatchedEntry[];
}
