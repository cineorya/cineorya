'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { AdminGuard } from '@/components/admin/admin-guard';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { AdminReport, ReportStatus } from '@/types/reports';

const STATUS_OPTIONS: { value: ReportStatus | ''; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'DISMISSED', label: 'Dismissed' },
];

const REASON_LABELS: Record<string, string> = {
  SPAM: 'Spam',
  HARASSMENT: 'Harassment',
  SPOILER: 'Unmarked spoiler',
  INAPPROPRIATE: 'Inappropriate content',
  OTHER: 'Other',
};

function ReportRow({ report }: { report: AdminReport }) {
  const queryClient = useQueryClient();

  const resolveMutation = useMutation({
    mutationFn: (status: 'RESOLVED' | 'DISMISSED') =>
      api.resolveAdminReport(report.id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
    },
  });

  return (
    <tr className="border-b border-neutral-800 align-top">
      <td className="p-3 text-sm">
        <Link
          href={`/users/${report.reporter.username}`}
          className="font-medium text-neutral-100 hover:text-white"
        >
          {report.reporter.username}
        </Link>
      </td>
      <td className="p-3 text-sm text-neutral-300">
        {report.targetType === 'REVIEW' && report.reportedReview ? (
          <>
            Review by{' '}
            <Link
              href={`/users/${report.reportedReview.author}`}
              className="font-medium text-neutral-100 hover:text-white"
            >
              {report.reportedReview.author}
            </Link>
            <p className="mt-1 max-w-md text-xs text-neutral-500">
              {report.reportedReview.review}
            </p>
          </>
        ) : report.reportedUser ? (
          <>
            User{' '}
            <Link
              href={`/users/${report.reportedUser.username}`}
              className="font-medium text-neutral-100 hover:text-white"
            >
              {report.reportedUser.username}
            </Link>
          </>
        ) : (
          <span className="text-neutral-500">Deleted content</span>
        )}
      </td>
      <td className="p-3 text-sm text-neutral-300">
        {REASON_LABELS[report.reason] ?? report.reason}
      </td>
      <td className="max-w-xs p-3 text-sm text-neutral-400">
        {report.details ?? '—'}
      </td>
      <td className="p-3 text-sm text-neutral-500">{report.status}</td>
      <td className="p-3 text-sm text-neutral-500">
        {new Date(report.createdAt).toLocaleDateString()}
      </td>
      <td className="p-3">
        {report.status === 'PENDING' && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={resolveMutation.isPending}
              onClick={() => resolveMutation.mutate('RESOLVED')}
            >
              Resolve
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={resolveMutation.isPending}
              onClick={() => resolveMutation.mutate('DISMISSED')}
            >
              Dismiss
            </Button>
          </div>
        )}
      </td>
    </tr>
  );
}

function AdminReportsContent() {
  const [status, setStatus] = useState<ReportStatus | ''>('PENDING');
  const [page, setPage] = useState(1);

  const reportsQuery = useQuery({
    queryKey: ['admin', 'reports', status, page],
    queryFn: () =>
      api.getAdminReports({ page, status: status || undefined }),
  });

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Reports</h1>

      <Select
        className="max-w-xs"
        value={status}
        onChange={(e) => {
          setStatus(e.target.value as ReportStatus | '');
          setPage(1);
        }}
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>

      {reportsQuery.isLoading && <Skeleton className="h-64 w-full" />}
      {reportsQuery.isError && <ErrorState message="Failed to load reports." />}

      {reportsQuery.data && reportsQuery.data.results.length === 0 && (
        <p className="py-12 text-center text-sm text-neutral-500">
          No reports found.
        </p>
      )}

      {reportsQuery.data && reportsQuery.data.results.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-neutral-800">
            <table className="w-full text-left">
              <thead className="bg-neutral-900/60 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="p-3">Reported by</th>
                  <th className="p-3">Target</th>
                  <th className="p-3">Reason</th>
                  <th className="p-3">Details</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {reportsQuery.data.results.map((report) => (
                  <ReportRow key={report.id} report={report} />
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={reportsQuery.data.page}
            totalPages={reportsQuery.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <AdminGuard>
      <AdminReportsContent />
    </AdminGuard>
  );
}
