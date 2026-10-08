import { ActivityType, MediaType } from '@prisma/client';

export interface FeedItem {
  id: string;
  type: ActivityType;
  createdAt: Date;
  user: {
    username: string;
    avatarUrl: string | null;
  };
  title: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    posterPath: string | null;
  };
  ratingValue: number | null;
}

export interface PaginatedFeed {
  page: number;
  totalPages: number;
  totalResults: number;
  results: FeedItem[];
}
