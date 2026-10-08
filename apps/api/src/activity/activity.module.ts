import { Module } from '@nestjs/common';
import { FriendsModule } from '../friends/friends.module';
import { ActivityService } from './activity.service';
import { FeedController } from './feed.controller';

@Module({
  imports: [FriendsModule],
  controllers: [FeedController],
  providers: [ActivityService],
  exports: [ActivityService],
})
export class ActivityModule {}
