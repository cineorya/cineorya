import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MediaType } from '@prisma/client';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaginationQueryDto } from '../tmdb/dto/pagination-query.dto';
import { MediaTypeQueryDto } from '../common/dto/media-type-query.dto';
import { UpdateRatingDto } from './dto/update-rating.dto';
import { UpsertRatingDto } from './dto/upsert-rating.dto';
import { RatingsService } from './ratings.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@ApiTags('Ratings')
@Controller()
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Post('ratings')
  rate(@Req() req: AuthenticatedRequest, @Body() dto: UpsertRatingDto) {
    return this.ratingsService.upsertRating(req.user.sub, dto);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Get('ratings/me')
  getMyRatings(@Req() req: AuthenticatedRequest) {
    return this.ratingsService.getMyRatings(req.user.sub);
  }

  // tmdbId alone is ambiguous (a movie and a TV show can share the same
  // TMDB id), so the caller must say which one it means via ?mediaType=.
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Get('ratings/me/:tmdbId')
  async getMyRatingForMovie(
    @Req() req: AuthenticatedRequest,
    @Param('tmdbId', ParseIntPipe) tmdbId: number,
    @Query() query: MediaTypeQueryDto,
  ) {
    const rating = await this.ratingsService.getMyRatingForMovie(
      req.user.sub,
      tmdbId,
      query.mediaType,
    );
    return { rating };
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Patch('ratings/:id')
  updateRating(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateRatingDto,
  ) {
    return this.ratingsService.updateRating(req.user.sub, id, dto);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Delete('ratings/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteRating(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.ratingsService.deleteRating(req.user.sub, id);
  }

  // The /movies and /tv route prefixes unambiguously convey mediaType
  // themselves, so no extra query param is needed on these four.
  @Get('movies/:tmdbId/ratings')
  getPublicMovieRatings(
    @Param('tmdbId', ParseIntPipe) tmdbId: number,
    @Query() query: PaginationQueryDto,
  ) {
    return this.ratingsService.getPublicRatings(
      tmdbId,
      MediaType.MOVIE,
      query.page ?? 1,
    );
  }

  @Get('movies/:tmdbId/rating-summary')
  getMovieRatingSummary(@Param('tmdbId', ParseIntPipe) tmdbId: number) {
    return this.ratingsService.getRatingSummary(tmdbId, MediaType.MOVIE);
  }

  @Get('tv/:tmdbId/ratings')
  getPublicTvRatings(
    @Param('tmdbId', ParseIntPipe) tmdbId: number,
    @Query() query: PaginationQueryDto,
  ) {
    return this.ratingsService.getPublicRatings(
      tmdbId,
      MediaType.TV,
      query.page ?? 1,
    );
  }

  @Get('tv/:tmdbId/rating-summary')
  getTvRatingSummary(@Param('tmdbId', ParseIntPipe) tmdbId: number) {
    return this.ratingsService.getRatingSummary(tmdbId, MediaType.TV);
  }
}
