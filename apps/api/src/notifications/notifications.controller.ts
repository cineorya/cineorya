import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaginationQueryDto } from '../tmdb/dto/pagination-query.dto';
import { NotificationsService } from './notifications.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('unread-count')
  async getUnreadCount(@Req() req: AuthenticatedRequest) {
    const count = await this.notifications.getUnreadCount(req.user.sub);
    return { count };
  }

  @Get()
  getNotifications(
    @Req() req: AuthenticatedRequest,
    @Query() query: PaginationQueryDto,
  ) {
    return this.notifications.getNotifications(req.user.sub, query.page ?? 1);
  }

  @Patch('read-all')
  markAllRead(@Req() req: AuthenticatedRequest) {
    return this.notifications.markAllRead(req.user.sub);
  }

  @Patch(':id/read')
  markRead(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.notifications.markRead(req.user.sub, id);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAll(@Req() req: AuthenticatedRequest) {
    return this.notifications.deleteAll(req.user.sub);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.notifications.deleteNotification(req.user.sub, id);
  }
}
