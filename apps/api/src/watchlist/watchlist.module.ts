import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { FriendsModule } from '../friends/friends.module';
import { MovieCatalogModule } from '../movies/movie-catalog.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TmdbModule } from '../tmdb/tmdb.module';
import { WatchlistController } from './watchlist.controller';
import { WatchlistService } from './watchlist.service';

@Module({
  imports: [
    MovieCatalogModule,
    TmdbModule,
    ActivityModule,
    FriendsModule,
    NotificationsModule,
  ],
  controllers: [WatchlistController],
  providers: [WatchlistService],
})
export class WatchlistModule {}
