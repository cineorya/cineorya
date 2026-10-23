import { QueryClient } from '@tanstack/react-query';
import { PaginatedNotifications } from '@/types/notifications';

// Patches the already-fetched notification list/unread-count directly in
// the React Query cache instead of invalidating + waiting for a fresh GET
// round-trip. A click should feel instant — invalidateQueries() alone adds
// a full extra network request before the UI reflects anything.
const LIST_KEY = ['notifications', 'list'];
const UNREAD_COUNT_KEY = ['notifications', 'unread-count'];

function bumpUnreadCount(queryClient: QueryClient, delta: number) {
  queryClient.setQueryData<{ count: number }>(UNREAD_COUNT_KEY, (old) =>
    old ? { count: Math.max(0, old.count + delta) } : old,
  );
}

export function markNotificationReadInCache(queryClient: QueryClient, id: string) {
  let wasUnread = false;
  queryClient.setQueriesData<PaginatedNotifications>({ queryKey: LIST_KEY }, (old) => {
    if (!old) return old;
    return {
      ...old,
      results: old.results.map((n) => {
        if (n.id !== id) return n;
        if (!n.isRead) wasUnread = true;
        return { ...n, isRead: true };
      }),
    };
  });
  if (wasUnread) {
    bumpUnreadCount(queryClient, -1);
  }
}

export function markAllNotificationsReadInCache(queryClient: QueryClient) {
  queryClient.setQueriesData<PaginatedNotifications>({ queryKey: LIST_KEY }, (old) => {
    if (!old) return old;
    return { ...old, results: old.results.map((n) => ({ ...n, isRead: true })) };
  });
  queryClient.setQueryData(UNREAD_COUNT_KEY, { count: 0 });
}

export function removeNotificationFromCache(queryClient: QueryClient, id: string) {
  let wasUnread = false;
  queryClient.setQueriesData<PaginatedNotifications>({ queryKey: LIST_KEY }, (old) => {
    if (!old) return old;
    const removed = old.results.find((n) => n.id === id);
    if (removed && !removed.isRead) wasUnread = true;
    return {
      ...old,
      results: old.results.filter((n) => n.id !== id),
      totalResults: Math.max(0, old.totalResults - 1),
    };
  });
  if (wasUnread) {
    bumpUnreadCount(queryClient, -1);
  }
}
