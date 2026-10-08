import { Module } from '@nestjs/common';
import { MovieCatalogModule } from '../movies/movie-catalog.module';
import { RatingsController } from './ratings.controller';
import { RatingsService } from './ratings.service';

@Module({
  imports: [MovieCatalogModule],
  controllers: [RatingsController],
  providers: [RatingsService],
})
export class RatingsModule {}
