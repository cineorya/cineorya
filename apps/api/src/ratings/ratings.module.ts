import { Module } from '@nestjs/common';
import { TmdbModule } from '../tmdb/tmdb.module';
import { RatingsController } from './ratings.controller';
import { RatingsService } from './ratings.service';

@Module({
  imports: [TmdbModule],
  controllers: [RatingsController],
  providers: [RatingsService],
})
export class RatingsModule {}
