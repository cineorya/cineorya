import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/types/jwt-payload.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateReportDto } from './dto/create-report.dto';
import { ReportsService } from './reports.service';

interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  createReport(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateReportDto,
  ) {
    return this.reportsService.createReport(req.user.sub, dto);
  }
}
