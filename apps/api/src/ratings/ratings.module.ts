import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { MovieCatalogModule } from '../movies/movie-catalog.module';
import { RatingsController } from './ratings.controller';
import { RatingsService } from './ratings.service';

@Module({
  imports: [MovieCatalogModule, ActivityModule],
  controllers: [RatingsController],
  providers: [RatingsService],
})
export class RatingsModule {}
