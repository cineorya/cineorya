import { MediaType, NotificationType } from '@prisma/client';

export interface NotificationActor {
  username: string;
  avatarUrl: string | null;
}

export interface NotificationTitle {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
}

export interface NotificationResponse {
  id: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: Date;
  ratingValue: number | null;
  actor: NotificationActor | null;
  title: NotificationTitle | null;
}

export interface PaginatedNotifications {
  page: number;
  totalPages: number;
  totalResults: number;
  results: NotificationResponse[];
}
