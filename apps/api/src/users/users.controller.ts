import {
  BadRequestException,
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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MediaTypeQueryDto } from '../common/dto/media-type-query.dto';
import { FriendsService } from '../friends/friends.service';
import { PaginationQueryDto } from '../tmdb/dto/pagination-query.dto';
import { AVATAR_URL_PREFIX, avatarUploadOptions } from './avatar-upload.config';
import { AddFavoriteDto } from './dto/add-favorite.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { SearchUsersQueryDto } from './dto/search-users-query.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly friendsService: FriendsService,
  ) {}

  // Static routes ("me", "search") are declared before the dynamic
  // ":username" routes below so they aren't swallowed by the param route
  // (same path depth, same GET method).
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMyProfile(@Req() req: AuthenticatedRequest) {
    return this.usersService.getMyProfile(req.user.sub);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateMyProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(req.user.sub, dto);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMyAccount(
    @Req() req: AuthenticatedRequest,
    @Body() dto: DeleteAccountDto,
  ) {
    return this.usersService.deleteOwnAccount(req.user.sub, dto.password);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('file', avatarUploadOptions))
  uploadAvatar(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    const avatarUrl = `${req.protocol}://${req.get('host')}${AVATAR_URL_PREFIX}${file.filename}`;
    return this.usersService.updateAvatar(req.user.sub, avatarUrl);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Get('me/favorites/:tmdbId')
  async getMyFavorite(
    @Req() req: AuthenticatedRequest,
    @Param('tmdbId', ParseIntPipe) tmdbId: number,
    @Query() query: MediaTypeQueryDto,
  ) {
    const favorite = await this.usersService.getMyFavorite(
      req.user.sub,
      tmdbId,
      query.mediaType,
    );
    return { favorite };
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Post('me/favorites')
  addFavorite(@Req() req: AuthenticatedRequest, @Body() dto: AddFavoriteDto) {
    return this.usersService.addFavorite(req.user.sub, dto);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Delete('me/favorites/:tmdbId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeFavorite(
    @Req() req: AuthenticatedRequest,
    @Param('tmdbId', ParseIntPipe) tmdbId: number,
    @Query() query: MediaTypeQueryDto,
  ) {
    return this.usersService.removeFavorite(
      req.user.sub,
      tmdbId,
      query.mediaType,
    );
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Get('search')
  searchUsers(
    @Req() req: AuthenticatedRequest,
    @Query() query: SearchUsersQueryDto,
  ) {
    return this.usersService.searchUsers(req.user.sub, query.query);
  }

  @Get(':username')
  getPublicProfile(@Param('username') username: string) {
    return this.usersService.getPublicProfile(username);
  }

  @Get(':username/favorites')
  getFavorites(
    @Param('username') username: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.usersService.getFavorites(username, query.page ?? 1);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Get(':username/friendship-status')
  async getFriendshipStatus(
    @Req() req: AuthenticatedRequest,
    @Param('username') username: string,
  ) {
    const status = await this.friendsService.getFriendshipStatus(
      req.user.sub,
      username,
    );
    return { status };
  }
}
