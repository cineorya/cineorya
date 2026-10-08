export type ActivityType =
  | 'RATED_TITLE'
  | 'ADDED_TO_WATCHLIST'
  | 'STARTED_WATCHING'
  | 'WATCHED_TITLE'
  | 'FAVORITED_TITLE';

export interface FeedItem {
  id: string;
  type: ActivityType;
  createdAt: string;
  user: {
    username: string;
    avatarUrl: string | null;
  };
  title: {
    tmdbId: number;
    mediaType: 'MOVIE' | 'TV';
    title: string;
    posterPath: string | null;
  };
  ratingValue: number | null;
}
