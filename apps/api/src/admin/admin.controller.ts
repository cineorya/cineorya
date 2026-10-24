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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminService } from './admin.service';
import { Roles } from './decorators/roles.decorator';
import { ImportTitleDto } from './dto/import-title.dto';
import { ListReportsQueryDto } from './dto/list-reports-query.dto';
import { ListReviewsQueryDto } from './dto/list-reviews-query.dto';
import { ListTitlesQueryDto } from './dto/list-titles-query.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { ResolveReportDto } from './dto/resolve-report.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateTitleDto } from './dto/update-title.dto';
import { RolesGuard } from './guards/roles.guard';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@ApiTags('Admin')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('stats')
  getStats() {
    return this.admin.getStats();
  }

  @Get('users')
  listUsers(@Query() query: ListUsersQueryDto) {
    return this.admin.listUsers(query);
  }

  @Get('users/:id')
  getUserDetail(@Param('id') id: string) {
    return this.admin.getUserDetail(id);
  }

  @Patch('users/:id/role')
  updateUserRole(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.admin.updateUserRole(req.user.sub, id, dto.role);
  }

  @Delete('users/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteUser(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.admin.deleteUser(req.user.sub, id);
  }

  @Get('reviews')
  listReviews(@Query() query: ListReviewsQueryDto) {
    return this.admin.listReviews(query);
  }

  @Delete('reviews/:ratingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteReview(@Param('ratingId') ratingId: string) {
    return this.admin.deleteReview(ratingId);
  }

  @Get('reports')
  listReports(@Query() query: ListReportsQueryDto) {
    return this.admin.listReports(query);
  }

  @Patch('reports/:id')
  resolveReport(@Param('id') id: string, @Body() dto: ResolveReportDto) {
    return this.admin.resolveReport(id, dto.status);
  }

  @Get('titles')
  listTitles(@Query() query: ListTitlesQueryDto) {
    return this.admin.listTitles(query);
  }

  @Post('titles/import')
  importTitle(@Body() dto: ImportTitleDto) {
    return this.admin.importTitle(dto.tmdbId, dto.mediaType);
  }

  @Patch('titles/:id')
  updateTitle(@Param('id') id: string, @Body() dto: UpdateTitleDto) {
    return this.admin.updateTitle(id, dto);
  }
}
