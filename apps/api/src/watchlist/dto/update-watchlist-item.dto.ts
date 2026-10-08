import { WatchStatus } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateWatchlistItemDto {
  @IsOptional()
  @IsEnum(WatchStatus)
  status?: WatchStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  currentSeason?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  currentEpisode?: number;
}
