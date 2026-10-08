export type WatchStatus = 'PLANNED' | 'WATCHING' | 'WATCHED';

export interface WatchlistItem {
  id: string;
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  status: WatchStatus;
  currentSeason: number | null;
  currentEpisode: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface WatchlistUpsertInput {
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  status: WatchStatus;
  currentSeason?: number;
  currentEpisode?: number;
}

export interface WatchlistUpdateInput {
  status?: WatchStatus;
  currentSeason?: number;
  currentEpisode?: number;
}
