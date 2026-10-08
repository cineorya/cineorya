import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

// Deliberately excludes id/tmdbId/mediaType — those identify the title and
// must never be mass-assignable through this endpoint (enforced both by
// their absence here and by the global ValidationPipe's `whitelist: true`,
// which strips any extra fields a caller sends anyway).
export class UpdateTitleDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  originalTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  overview?: string;

  @IsOptional()
  @IsString()
  posterPath?: string;

  @IsOptional()
  @IsString()
  backdropPath?: string;

  @IsOptional()
  @IsDateString()
  releaseDate?: string;
}
