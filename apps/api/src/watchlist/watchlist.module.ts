import { Module } from '@nestjs/common';
import { MovieCatalogModule } from '../movies/movie-catalog.module';
import { TmdbModule } from '../tmdb/tmdb.module';
import { WatchlistController } from './watchlist.controller';
import { WatchlistService } from './watchlist.service';

@Module({
  imports: [MovieCatalogModule, TmdbModule],
  controllers: [WatchlistController],
  providers: [WatchlistService],
})
export class WatchlistModule {}
