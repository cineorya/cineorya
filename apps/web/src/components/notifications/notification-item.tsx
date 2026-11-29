'use client';

import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Trash2, User as UserIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { AppNotification } from '@/types/notifications';
import { cn } from '@/lib/utils';
import {
  markNotificationReadInCache,
  removeNotificationFromCache,
} from '@/lib/notifications-cache';
import { describeRequestError } from '@/components/friends/request-lists';

function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60_000);

  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function describeNotification(notification: AppNotification) {
  const actorLink = notification.actor ? (
    <Link
      href={`/users/${notification.actor.username}`}
      className="font-medium text-neutral-100 hover:text-white"
    >
      {notification.actor.username}
    </Link>
  ) : (
    <span className="font-medium text-neutral-100">Someone</span>
  );

  const titleLink = notification.title ? (
    <Link
      href={`/${notification.title.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${notification.title.tmdbId}`}
      className="font-medium text-neutral-100 hover:text-white"
    >
      {notification.title.title}
    </Link>
  ) : null;

  switch (notification.type) {
    case 'FRIEND_REQUEST':
      return <>{actorLink} sent you a friend request</>;
    case 'FRIEND_REQUEST_ACCEPTED':
      return <>{actorLink} accepted your friend request</>;
    case 'FRIEND_RATED_TITLE':
      return (
        <>
          {actorLink} rated {titleLink} {notification.ratingValue}/10
        </>
      );
    case 'FRIEND_WATCHED_TITLE':
      return <>{actorLink} watched {titleLink}</>;
    default:
      return null;
  }
}

export function NotificationItem({
  notification,
  isPendingFriendRequest,
  friendshipId,
}: {
  notification: AppNotification;
  isPendingFriendRequest: boolean;
  friendshipId?: string;
}) {
  const queryClient = useQueryClient();

  // Friends/friend-requests change rarely enough that a normal
  // invalidate+refetch is fine for them. The notification itself is patched
  // directly in the cache (see notifications-cache.ts) so the click feels
  // instant instead of waiting on a second network round-trip.
  const invalidateFriendData = () => {
    queryClient.invalidateQueries({ queryKey: ['friends'] });
    queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
  };

  const markReadMutation = useMutation({
    mutationFn: () => api.markNotificationRead(notification.id),
    onSuccess: () => markNotificationReadInCache(queryClient, notification.id),
  });
  const deleteMutation = useMutation({
    mutationFn: () => api.deleteNotification(notification.id),
    onSuccess: () => removeNotificationFromCache(queryClient, notification.id),
  });
  // Responding to a friend request is itself a clear "I've seen this" signal,
  // so it also marks the notification read — no separate click needed.
  const acceptMutation = useMutation({
    mutationFn: async () => {
      await api.acceptFriendRequest(friendshipId as string);
      if (!notification.isRead) {
        await api.markNotificationRead(notification.id);
      }
    },
    onSuccess: () => {
      markNotificationReadInCache(queryClient, notification.id);
      invalidateFriendData();
    },
    // Stale request (already handled/cancelled elsewhere): refresh so the
    // buttons disappear instead of failing silently.
    onError: invalidateFriendData,
  });
  const rejectMutation = useMutation({
    mutationFn: async () => {
      await api.rejectFriendRequest(friendshipId as string);
      if (!notification.isRead) {
        await api.markNotificationRead(notification.id);
      }
    },
    onSuccess: () => {
      markNotificationReadInCache(queryClient, notification.id);
      invalidateFriendData();
    },
    // Stale request (already handled/cancelled elsewhere): refresh so the
    // buttons disappear instead of failing silently.
    onError: invalidateFriendData,
  });

  const busy =
    markReadMutation.isPending ||
    deleteMutation.isPending ||
    acceptMutation.isPending ||
    rejectMutation.isPending;

  const showMarkReadButton =
    !notification.isRead && !(notification.type === 'FRIEND_REQUEST' && isPendingFriendRequest);

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border p-3',
        notification.isRead
          ? 'border-neutral-800 bg-neutral-900/40'
          : 'border-red-900/50 bg-red-950/10',
      )}
    >
      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
        {notification.actor?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={notification.actor.avatarUrl}
            alt={notification.actor.username}
            className="h-full w-full object-cover"
          />
        ) : (
          <UserIcon className="h-4 w-4 text-neutral-500" />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1">
        <p className="text-sm text-neutral-300">{describeNotification(notification)}</p>
        <span className="text-xs text-neutral-500">
          {formatRelativeTime(notification.createdAt)}
        </span>

        {notification.type === 'FRIEND_REQUEST' && isPendingFriendRequest && (
          <div className="mt-1 flex gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => acceptMutation.mutate()}
            >
              Accept
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => rejectMutation.mutate()}
            >
              Reject
            </Button>
          </div>
        )}
        {(acceptMutation.isError || rejectMutation.isError) && (
          <p role="alert" className="text-xs text-red-400">
            {describeRequestError((acceptMutation.error ?? rejectMutation.error)!)}
          </p>
        )}
      </div>

      <div className="flex flex-shrink-0 gap-1">
        {showMarkReadButton && (
          <button
            type="button"
            title="Mark as read"
            disabled={busy}
            onClick={() => markReadMutation.mutate()}
            className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-white disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          title="Delete"
          disabled={busy}
          onClick={() => deleteMutation.mutate()}
          className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-red-400 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
