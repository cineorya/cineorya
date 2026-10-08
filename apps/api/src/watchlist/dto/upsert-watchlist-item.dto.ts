import { MediaType, WatchStatus } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

export class UpsertWatchlistItemDto {
  @IsInt()
  tmdbId: number;

  @IsEnum(MediaType)
  mediaType: MediaType;

  @IsEnum(WatchStatus)
  status: WatchStatus;

  // Only meaningful for TV — ignored (stored as null) for MOVIE.
  @IsOptional()
  @IsInt()
  @Min(1)
  currentSeason?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  currentEpisode?: number;
}
