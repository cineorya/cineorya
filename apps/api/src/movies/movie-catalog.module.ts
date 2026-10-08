import { Module } from '@nestjs/common';
import { TmdbModule } from '../tmdb/tmdb.module';
import { MovieCatalogService } from './movie-catalog.service';

@Module({
  imports: [TmdbModule],
  providers: [MovieCatalogService],
  exports: [MovieCatalogService],
})
export class MovieCatalogModule {}
