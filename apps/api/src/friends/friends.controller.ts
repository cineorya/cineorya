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
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SendFriendRequestDto } from './dto/send-friend-request.dto';
import { FriendsService } from './friends.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@UseGuards(JwtAuthGuard)
@Controller()
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Post('friends/requests')
  sendRequest(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SendFriendRequestDto,
  ) {
    return this.friendsService.sendRequest(req.user.sub, dto.username);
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
  accept(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.friendsService.acceptRequest(req.user.sub, id);
  }

  @Patch('friends/requests/:id/reject')
  reject(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.friendsService.rejectRequest(req.user.sub, id);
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
