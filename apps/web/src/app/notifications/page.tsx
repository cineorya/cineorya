'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { NotificationItem } from '@/components/notifications/notification-item';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { markAllNotificationsReadInCache } from '@/lib/notifications-cache';

export default function NotificationsPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications', 'list', page],
    queryFn: () => api.getNotifications(page),
    enabled: isAuthenticated,
  });

  // Used only to know which FRIEND_REQUEST notifications are still
  // actionable (still PENDING) and what friendship id Accept/Reject needs —
  // reuses the existing Friends API rather than duplicating that logic.
  const incomingQuery = useQuery({
    queryKey: ['friend-requests', 'incoming'],
    queryFn: api.getIncomingFriendRequests,
    enabled: isAuthenticated,
  });

  const markAllReadMutation = useMutation({
    mutationFn: api.markAllNotificationsRead,
    onSuccess: () => markAllNotificationsReadInCache(queryClient),
  });

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-white">Notifications</h1>
        <p className="text-neutral-400">Log in to see your notifications.</p>
        <Link
          href={`/login?redirect=${encodeURIComponent('/notifications')}`}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Log in
        </Link>
      </div>
    );
  }

  const incomingByUsername = new Map(
    (incomingQuery.data ?? []).map((req) => [req.username, req.id]),
  );
  const hasUnread = query.data?.results.some((n) => !n.isRead) ?? false;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Notifications</h1>
        {hasUnread && (
          <Button
            variant="outline"
            size="sm"
            disabled={markAllReadMutation.isPending}
            onClick={() => markAllReadMutation.mutate()}
          >
            Mark all as read
          </Button>
        )}
      </div>

      {query.isLoading && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}

      {query.isError && <ErrorState message="Failed to load notifications." />}

      {query.data && query.data.results.length === 0 && (
        <p className="py-12 text-center text-sm text-neutral-500">
          No notifications yet.
        </p>
      )}

      {query.data && query.data.results.length > 0 && (
        <>
          <div className="flex flex-col gap-2">
            {query.data.results.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                isPendingFriendRequest={
                  notification.type === 'FRIEND_REQUEST' &&
                  !!notification.actor &&
                  incomingByUsername.has(notification.actor.username)
                }
                friendshipId={
                  notification.actor
                    ? incomingByUsername.get(notification.actor.username)
                    : undefined
                }
              />
            ))}
          </div>

          <Pagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
