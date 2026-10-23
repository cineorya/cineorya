'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { AdminGuard } from '@/components/admin/admin-guard';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminStats } from '@/types/admin';

const STAT_CARDS: { key: keyof AdminStats; label: string }[] = [
  { key: 'usersCount', label: 'Users' },
  { key: 'moviesCount', label: 'Movies' },
  { key: 'tvShowsCount', label: 'TV Shows' },
  { key: 'ratingsCount', label: 'Ratings' },
  { key: 'reviewsCount', label: 'Reviews' },
  { key: 'watchlistItemsCount', label: 'Watchlist Items' },
  { key: 'friendshipsCount', label: 'Friendships' },
];

function AdminDashboardContent() {
  const query = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: api.getAdminStats,
  });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
        <p className="text-sm text-neutral-400">Overview of Cineorya&apos;s data.</p>
      </div>

      {query.isLoading && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      )}

      {query.isError && <ErrorState message="Failed to load dashboard stats." />}

      {query.data && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {STAT_CARDS.map((card) => (
              <div
                key={card.key}
                className="flex flex-col gap-1 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4"
              >
                <span className="text-xs font-medium uppercase tracking-wide text-neutral-500">
                  {card.label}
                </span>
                <span className="text-2xl font-bold text-white">
                  {query.data[card.key]}
                </span>
              </div>
            ))}
          </div>

          <p className="text-sm text-neutral-500">
            {query.data.newUsersLast7Days} new user
            {query.data.newUsersLast7Days === 1 ? '' : 's'} and{' '}
            {query.data.ratingsLast7Days} rating
            {query.data.ratingsLast7Days === 1 ? '' : 's'} in the last 7 days.
          </p>
        </>
      )}

      <div className="flex flex-wrap gap-3">
        <Link
          href="/admin/users"
          className="rounded-md bg-neutral-800 px-4 py-2 text-sm font-medium text-neutral-100 hover:bg-neutral-700"
        >
          Manage Users
        </Link>
        <Link
          href="/admin/titles"
          className="rounded-md bg-neutral-800 px-4 py-2 text-sm font-medium text-neutral-100 hover:bg-neutral-700"
        >
          Manage Titles
        </Link>
        <Link
          href="/admin/reviews"
          className="rounded-md bg-neutral-800 px-4 py-2 text-sm font-medium text-neutral-100 hover:bg-neutral-700"
        >
          Moderate Reviews
        </Link>
        <Link
          href="/admin/reports"
          className="rounded-md bg-neutral-800 px-4 py-2 text-sm font-medium text-neutral-100 hover:bg-neutral-700"
        >
          Reports
        </Link>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminGuard>
      <AdminDashboardContent />
    </AdminGuard>
  );
}
