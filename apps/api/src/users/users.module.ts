import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { FriendsModule } from '../friends/friends.module';
import { MovieCatalogModule } from '../movies/movie-catalog.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [MovieCatalogModule, FriendsModule, ActivityModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
