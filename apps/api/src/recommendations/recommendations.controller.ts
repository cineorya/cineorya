import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RecommendationsQueryDto } from './dto/recommendations-query.dto';
import { RecommendationsService } from './recommendations.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@UseGuards(JwtAuthGuard)
@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get()
  getRecommendations(
    @Req() req: AuthenticatedRequest,
    @Query() query: RecommendationsQueryDto,
  ) {
    return this.recommendations.getRecommendations(req.user.sub, query);
  }
}
