import { MediaType, WatchStatus } from '@prisma/client';

export interface WatchlistItemResponse {
  id: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  releaseDate: Date | null;
  status: WatchStatus;
  currentSeason: number | null;
  currentEpisode: number | null;
  createdAt: Date;
  updatedAt: Date;
}
