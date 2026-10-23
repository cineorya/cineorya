import { MediaType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpsertRatingDto {
  @IsInt()
  tmdbId: number;

  @IsEnum(MediaType)
  mediaType: MediaType;

  @IsInt()
  @Min(1)
  @Max(10)
  plot: number;

  @IsInt()
  @Min(1)
  @Max(10)
  acting: number;

  @IsInt()
  @Min(1)
  @Max(10)
  visuals: number;

  @IsInt()
  @Min(1)
  @Max(10)
  music: number;

  @IsInt()
  @Min(1)
  @Max(10)
  overall: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  review?: string;

  @IsOptional()
  @IsBoolean()
  containsSpoiler?: boolean;
}
