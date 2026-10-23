import { MediaType } from './catalog';

export interface RatingInput {
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  plot: number;
  acting: number;
  visuals: number;
  music: number;
  overall: number;
  review?: string;
  containsSpoiler?: boolean;
}

export interface RatingUpdateInput {
  plot?: number;
  acting?: number;
  visuals?: number;
  music?: number;
  overall?: number;
  review?: string;
  containsSpoiler?: boolean;
}

export interface Rating {
  id: string;
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  movieTitle: string;
  posterPath: string | null;
  plot: number;
  acting: number;
  visuals: number;
  music: number;
  overall: number;
  review: string | null;
  containsSpoiler: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicRating {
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
  createdAt: string;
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

export function toRatingMediaType(mediaType: MediaType): 'MOVIE' | 'TV' {
  return mediaType === 'movie' ? 'MOVIE' : 'TV';
}
