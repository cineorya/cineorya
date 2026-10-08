import { MediaType } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class MediaTypeQueryDto {
  @IsEnum(MediaType)
  mediaType: MediaType;
}
