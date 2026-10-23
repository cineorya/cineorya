import { MediaType } from '@prisma/client';

export interface RatingResponse {
  id: string;
  tmdbId: number;
  mediaType: MediaType;
  movieTitle: string;
  posterPath: string | null;
  plot: number;
  acting: number;
  visuals: number;
  music: number;
  overall: number;
  review: string | null;
  containsSpoiler: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicRatingResponse {
  id: string;
  username: string;
  avatarUrl: string | null;
  plot: number;
  acting: number;
  visuals: number;
  music: number;
  overall: number;
  review: string | null;
  containsSpoiler: boolean;
  createdAt: Date;
}

export interface RatingSummary {
  average: number;
  count: number;
  criteria: {
    plot: number;
    acting: number;
    visuals: number;
    music: number;
    overall: number;
  };
}
