import { MediaType } from '@prisma/client';
import { IsEnum, IsInt } from 'class-validator';

export class AddFavoriteDto {
  @IsInt()
  tmdbId: number;

  @IsEnum(MediaType)
  mediaType: MediaType;
}
