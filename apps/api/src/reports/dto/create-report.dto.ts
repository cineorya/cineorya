import { ReportReason, ReportTargetType } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CreateReportDto {
  @IsEnum(ReportTargetType)
  targetType!: ReportTargetType;

  @ValidateIf((dto: CreateReportDto) => dto.targetType === ReportTargetType.REVIEW)
  @IsUUID()
  reportedRatingId?: string;

  @ValidateIf((dto: CreateReportDto) => dto.targetType === ReportTargetType.USER)
  @IsString()
  reportedUsername?: string;

  @IsEnum(ReportReason)
  reason!: ReportReason;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  details?: string;
}
