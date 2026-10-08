import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaginationQueryDto } from '../tmdb/dto/pagination-query.dto';
import { ActivityService } from './activity.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@UseGuards(JwtAuthGuard)
@Controller('feed')
export class FeedController {
  constructor(private readonly activityService: ActivityService) {}

  @Get()
  getFeed(
    @Req() req: AuthenticatedRequest,
    @Query() query: PaginationQueryDto,
  ) {
    return this.activityService.getFriendsFeed(req.user.sub, query.page ?? 1);
  }
}
