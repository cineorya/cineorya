import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateRatingDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  plot?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  acting?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  visuals?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  music?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  overall?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  review?: string;

  @IsOptional()
  @IsBoolean()
  containsSpoiler?: boolean;
}
