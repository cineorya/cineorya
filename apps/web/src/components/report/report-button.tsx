'use client';

import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Flag } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { ReportReason, ReportTargetType } from '@/types/reports';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'SPAM', label: 'Spam' },
  { value: 'HARASSMENT', label: 'Harassment' },
  { value: 'SPOILER', label: 'Unmarked spoiler' },
  { value: 'INAPPROPRIATE', label: 'Inappropriate content' },
  { value: 'OTHER', label: 'Other' },
];

interface ReportButtonProps {
  targetType: ReportTargetType;
  reportedRatingId?: string;
  reportedUsername?: string;
  /** The author/owner of the thing being reported — hides the button when
   * it's the current user's own review or account. */
  authorUsername?: string;
}

export function ReportButton({
  targetType,
  reportedRatingId,
  reportedUsername,
  authorUsername,
}: ReportButtonProps) {
  const { user, isAuthenticated } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('SPAM');
  const [details, setDetails] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      api.createReport({
        targetType,
        reportedRatingId,
        reportedUsername,
        reason,
        details: details.trim() || undefined,
      }),
    onSuccess: () => setSubmitted(true),
  });

  const close = () => {
    setIsOpen(false);
    setSubmitted(false);
    setDetails('');
    setReason('SPAM');
    mutation.reset();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const isOwnContent =
    !!authorUsername && authorUsername === user?.username;

  if (!isAuthenticated || isOwnContent) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Report"
        className="rounded-md p-1 text-neutral-500 hover:bg-neutral-800 hover:text-red-400"
      >
        <Flag className="h-3.5 w-3.5" />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-dialog-title"
            className="w-full max-w-sm rounded-lg border border-neutral-800 bg-neutral-900 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            {submitted ? (
              <div className="flex flex-col gap-4">
                <p className="text-sm text-neutral-200">
                  Thanks — your report has been submitted for review.
                </p>
                <Button variant="outline" size="sm" onClick={close}>
                  Close
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <h3
                  id="report-dialog-title"
                  className="text-sm font-semibold text-white"
                >
                  {targetType === 'REVIEW' ? 'Report this review' : 'Report this user'}
                </h3>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="report-reason-select"
                    className="text-sm font-medium text-neutral-300"
                  >
                    Reason
                  </label>
                  <Select
                    id="report-reason-select"
                    value={reason}
                    onChange={(e) => setReason(e.target.value as ReportReason)}
                  >
                    {REASONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <textarea
                  placeholder="Additional details (optional)"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  className="w-full rounded-md border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-red-500"
                />

                {mutation.error && (
                  <p className="text-sm text-red-400">
                    {mutation.error instanceof ApiError
                      ? mutation.error.message
                      : 'Failed to submit report.'}
                  </p>
                )}

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate()}
                  >
                    {mutation.isPending ? 'Submitting…' : 'Submit Report'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={close}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
