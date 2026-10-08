import { IsEnum, IsInt, Min } from 'class-validator';
import { MediaType } from '@prisma/client';

export class ImportTitleDto {
  @IsInt()
  @Min(1)
  tmdbId: number;

  @IsEnum(MediaType)
  mediaType: MediaType;
}
