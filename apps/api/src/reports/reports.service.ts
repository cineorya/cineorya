import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ReportTargetType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto } from './dto/create-report.dto';
import { ReportResponse } from './types';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async createReport(
    reporterId: string,
    dto: CreateReportDto,
  ): Promise<ReportResponse> {
    if (dto.targetType === ReportTargetType.REVIEW) {
      return this.createReviewReport(reporterId, dto);
    }
    return this.createUserReport(reporterId, dto);
  }

  private async createReviewReport(
    reporterId: string,
    dto: CreateReportDto,
  ): Promise<ReportResponse> {
    if (!dto.reportedRatingId) {
      throw new BadRequestException(
        'reportedRatingId is required for a REVIEW report',
      );
    }

    const rating = await this.prisma.rating.findUnique({
      where: { id: dto.reportedRatingId },
    });
    if (!rating) {
      throw new NotFoundException('Review not found');
    }
    if (rating.userId === reporterId) {
      throw new ForbiddenException('You cannot report your own review');
    }

    const report = await this.prisma.report.create({
      data: {
        reporterId,
        targetType: ReportTargetType.REVIEW,
        reportedRatingId: rating.id,
        reason: dto.reason,
        details: dto.details,
      },
    });

    return this.toResponse(report);
  }

  private async createUserReport(
    reporterId: string,
    dto: CreateReportDto,
  ): Promise<ReportResponse> {
    if (!dto.reportedUsername) {
      throw new BadRequestException(
        'reportedUsername is required for a USER report',
      );
    }

    const target = await this.prisma.user.findUnique({
      where: { username: dto.reportedUsername },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (target.id === reporterId) {
      throw new ForbiddenException('You cannot report yourself');
    }

    const report = await this.prisma.report.create({
      data: {
        reporterId,
        targetType: ReportTargetType.USER,
        reportedUserId: target.id,
        reason: dto.reason,
        details: dto.details,
      },
    });

    return this.toResponse(report);
  }

  private toResponse(report: {
    id: string;
    targetType: ReportTargetType;
    reason: ReportResponse['reason'];
    details: string | null;
    status: ReportResponse['status'];
    createdAt: Date;
  }): ReportResponse {
    return {
      id: report.id,
      targetType: report.targetType,
      reason: report.reason,
      details: report.details,
      status: report.status,
      createdAt: report.createdAt,
    };
  }
}
