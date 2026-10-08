import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class DiscoverQueryDto {
  @IsOptional()
  @IsIn(['movie', 'tv'])
  mediaType?: 'movie' | 'tv' = 'movie';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  genre?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(2100)
  year?: number;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(10)
  rating?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;
}
