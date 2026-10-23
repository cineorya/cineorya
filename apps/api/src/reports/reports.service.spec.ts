import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ReportReason, ReportTargetType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReportsService } from './reports.service';

const buildReport = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'report-1',
  reporterId: 'user-1',
  targetType: ReportTargetType.REVIEW,
  reportedRatingId: null,
  reportedUserId: null,
  reason: ReportReason.SPAM,
  details: null,
  status: 'PENDING',
  createdAt: new Date(),
  ...overrides,
});

describe('ReportsService', () => {
  let service: ReportsService;
  let prisma: {
    rating: { findUnique: jest.Mock };
    user: { findUnique: jest.Mock };
    report: { create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      rating: { findUnique: jest.fn() },
      user: { findUnique: jest.fn() },
      report: { create: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ReportsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get(ReportsService);
  });

  describe('createReport — REVIEW', () => {
    it('throws BadRequestException when reportedRatingId is missing', async () => {
      await expect(
        service.createReport('user-1', {
          targetType: ReportTargetType.REVIEW,
          reason: ReportReason.SPAM,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when the rating does not exist', async () => {
      prisma.rating.findUnique.mockResolvedValue(null);

      await expect(
        service.createReport('user-1', {
          targetType: ReportTargetType.REVIEW,
          reportedRatingId: 'rating-1',
          reason: ReportReason.SPAM,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when reporting your own review', async () => {
      prisma.rating.findUnique.mockResolvedValue({ id: 'rating-1', userId: 'user-1' });

      await expect(
        service.createReport('user-1', {
          targetType: ReportTargetType.REVIEW,
          reportedRatingId: 'rating-1',
          reason: ReportReason.SPAM,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('creates the report against the rating', async () => {
      prisma.rating.findUnique.mockResolvedValue({ id: 'rating-1', userId: 'user-2' });
      prisma.report.create.mockResolvedValue(buildReport({ reportedRatingId: 'rating-1' }));

      await service.createReport('user-1', {
        targetType: ReportTargetType.REVIEW,
        reportedRatingId: 'rating-1',
        reason: ReportReason.HARASSMENT,
        details: 'rude',
      });

      expect(prisma.report.create).toHaveBeenCalledWith({
        data: {
          reporterId: 'user-1',
          targetType: ReportTargetType.REVIEW,
          reportedRatingId: 'rating-1',
          reason: ReportReason.HARASSMENT,
          details: 'rude',
        },
      });
    });
  });

  describe('createReport — USER', () => {
    it('throws BadRequestException when reportedUsername is missing', async () => {
      await expect(
        service.createReport('user-1', {
          targetType: ReportTargetType.USER,
          reason: ReportReason.SPAM,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException for an unknown username', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.createReport('user-1', {
          targetType: ReportTargetType.USER,
          reportedUsername: 'ghost',
          reason: ReportReason.SPAM,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when reporting yourself', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1', username: 'me' });

      await expect(
        service.createReport('user-1', {
          targetType: ReportTargetType.USER,
          reportedUsername: 'me',
          reason: ReportReason.SPAM,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('creates the report against the user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'user-2', username: 'jane' });
      prisma.report.create.mockResolvedValue(
        buildReport({ targetType: ReportTargetType.USER, reportedUserId: 'user-2' }),
      );

      await service.createReport('user-1', {
        targetType: ReportTargetType.USER,
        reportedUsername: 'jane',
        reason: ReportReason.OTHER,
      });

      expect(prisma.report.create).toHaveBeenCalledWith({
        data: {
          reporterId: 'user-1',
          targetType: ReportTargetType.USER,
          reportedUserId: 'user-2',
          reason: ReportReason.OTHER,
          details: undefined,
        },
      });
    });
  });
});
