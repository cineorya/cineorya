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
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MediaTypeQueryDto } from '../common/dto/media-type-query.dto';
import { UpdateWatchlistItemDto } from './dto/update-watchlist-item.dto';
import { UpsertWatchlistItemDto } from './dto/upsert-watchlist-item.dto';
import { WatchlistQueryDto } from './dto/watchlist-query.dto';
import { WatchlistService } from './watchlist.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@ApiTags('Watchlist')
@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Post()
  addOrUpdate(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpsertWatchlistItemDto,
  ) {
    return this.watchlistService.upsertItem(req.user.sub, dto);
  }

  @Get()
  getWatchlist(
    @Req() req: AuthenticatedRequest,
    @Query() query: WatchlistQueryDto,
  ) {
    return this.watchlistService.getWatchlist(req.user.sub, query);
  }

  // tmdbId alone is ambiguous (a movie and a TV show can share the same
  // TMDB id), so the caller must say which one it means via ?mediaType=.
  @Get(':tmdbId')
  async getItem(
    @Req() req: AuthenticatedRequest,
    @Param('tmdbId', ParseIntPipe) tmdbId: number,
    @Query() query: MediaTypeQueryDto,
  ) {
    const item = await this.watchlistService.getItem(
      req.user.sub,
      tmdbId,
      query.mediaType,
    );
    return { item };
  }

  @Patch(':id')
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateWatchlistItemDto,
  ) {
    return this.watchlistService.updateItem(req.user.sub, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.watchlistService.deleteItem(req.user.sub, id);
  }
}
