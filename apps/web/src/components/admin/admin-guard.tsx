'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Frontend-only convenience: hides admin pages from non-admins so they
 * don't see a confusing UI. This is NOT the real security boundary — every
 * /admin/* API call is independently re-checked against the current DB
 * role by the backend's RolesGuard, regardless of what this component does.
 */
export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-white">Access denied</h1>
        <p className="text-neutral-400">
          You don&apos;t have permission to view this page.
        </p>
        <Link
          href="/"
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
