export type NotificationType =
  | 'FRIEND_REQUEST'
  | 'FRIEND_REQUEST_ACCEPTED'
  | 'FRIEND_RATED_TITLE'
  | 'FRIEND_WATCHED_TITLE';

export interface AppNotification {
  id: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: string;
  ratingValue: number | null;
  actor: {
    username: string;
    avatarUrl: string | null;
  } | null;
  title: {
    tmdbId: number;
    mediaType: 'MOVIE' | 'TV';
    title: string;
    posterPath: string | null;
  } | null;
}

export interface PaginatedNotifications {
  page: number;
  totalPages: number;
  totalResults: number;
  results: AppNotification[];
}
