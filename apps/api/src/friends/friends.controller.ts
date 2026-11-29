import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { SendFriendRequestDto } from './dto/send-friend-request.dto';
import { FriendsService } from './friends.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@ApiTags('Friends')
@Controller()
export class FriendsController {
  constructor(
    private readonly friendsService: FriendsService,
    private readonly notifications: NotificationsService,
  ) {}

  @Post('friends/requests')
  async sendRequest(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SendFriendRequestDto,
  ) {
    const friendship = await this.friendsService.sendRequest(
      req.user.sub,
      dto.username,
    );
    // Only reached when a request actually (re)entered PENDING — the
    // conflict cases (already pending/accepted) throw before this point.
    await this.notifications.createFriendRequestNotification(
      friendship.addresseeId,
      req.user.sub,
    );
    return friendship;
  }

  @Get('friends/requests/incoming')
  getIncoming(@Req() req: AuthenticatedRequest) {
    return this.friendsService.getIncomingRequests(req.user.sub);
  }

  @Get('friends/requests/outgoing')
  getOutgoing(@Req() req: AuthenticatedRequest) {
    return this.friendsService.getOutgoingRequests(req.user.sub);
  }

  @Patch('friends/requests/:id/accept')
  async accept(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const friendship = await this.friendsService.acceptRequest(
      req.user.sub,
      id,
    );
    await this.notifications.createFriendRequestAcceptedNotification(
      friendship.requesterId,
      req.user.sub,
    );
    await this.notifications.markFriendRequestNotificationsRead(
      req.user.sub,
      friendship.requesterId,
    );
    return friendship;
  }

  @Patch('friends/requests/:id/reject')
  async reject(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const friendship = await this.friendsService.rejectRequest(
      req.user.sub,
      id,
    );
    await this.notifications.markFriendRequestNotificationsRead(
      req.user.sub,
      friendship.requesterId,
    );
    return friendship;
  }

  @Get('friends')
  getFriends(@Req() req: AuthenticatedRequest) {
    return this.friendsService.getFriends(req.user.sub);
  }

  @Delete('friends/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.friendsService.removeOrCancel(req.user.sub, id);
  }
}
