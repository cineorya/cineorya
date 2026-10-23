import { ReportReason, ReportStatus, ReportTargetType } from '@prisma/client';

export interface ReportResponse {
  id: string;
  targetType: ReportTargetType;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  createdAt: Date;
}
