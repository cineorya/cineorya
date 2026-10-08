import { Module } from '@nestjs/common';
import { FriendsModule } from '../friends/friends.module';
import { TmdbModule } from '../tmdb/tmdb.module';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [FriendsModule, TmdbModule],
  controllers: [RecommendationsController],
  providers: [RecommendationsService],
})
export class RecommendationsModule {}
