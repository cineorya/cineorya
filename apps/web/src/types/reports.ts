export type ReportTargetType = 'REVIEW' | 'USER';

export type ReportReason =
  | 'SPAM'
  | 'HARASSMENT'
  | 'SPOILER'
  | 'INAPPROPRIATE'
  | 'OTHER';

export type ReportStatus = 'PENDING' | 'RESOLVED' | 'DISMISSED';

export interface CreateReportInput {
  targetType: ReportTargetType;
  reportedRatingId?: string;
  reportedUsername?: string;
  reason: ReportReason;
  details?: string;
}

export interface AdminReport {
  id: string;
  targetType: ReportTargetType;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
  reporter: { username: string };
  reportedReview: {
    ratingId: string;
    review: string | null;
    author: string;
  } | null;
  reportedUser: { username: string } | null;
}
