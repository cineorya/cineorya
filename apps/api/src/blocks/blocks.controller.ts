import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BlocksService } from './blocks.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@ApiTags('Users')
@Controller()
export class BlocksController {
  constructor(private readonly blocksService: BlocksService) {}

  @Get('users/me/blocked')
  getBlockedUsers(@Req() req: AuthenticatedRequest) {
    return this.blocksService.getBlockedUsers(req.user.sub);
  }

  @Post('users/:username/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  blockUser(
    @Req() req: AuthenticatedRequest,
    @Param('username') username: string,
  ) {
    return this.blocksService.blockUser(req.user.sub, username);
  }

  @Delete('users/:username/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  unblockUser(
    @Req() req: AuthenticatedRequest,
    @Param('username') username: string,
  ) {
    return this.blocksService.unblockUser(req.user.sub, username);
  }
}
