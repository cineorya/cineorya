'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const UNREAD_POLL_MS = 10_000;

const SOCIAL_QUERY_KEYS = [
  ['notifications', 'list'],
  ['friend-requests'],
  ['friendship-status'],
  ['friends'],
  ['feed'],
];

export function NotificationBell() {
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();

  const queryClient = useQueryClient();

  // Notifications are created by OTHER users' actions (a friend request,
  // an accepted request, a friend's rating), so nothing in this tab would
  // ever trigger a refetch. Poll the tiny unread-count endpoint while the
  // tab is visible (React Query pauses intervals in background tabs) and
  // always refetch on refocus — the global 60s staleTime would otherwise
  // skip the refocus refetch and the bell only updated after a reload.
  const { data } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: api.getUnreadNotificationCount,
    enabled: isAuthenticated,
    refetchInterval: UNREAD_POLL_MS,
    refetchOnWindowFocus: 'always',
  });

  const count = data?.count ?? 0;

  // A rising unread count means someone else changed social state — pull
  // fresh data for everything that depends on it (incoming requests,
  // friendship status buttons, friends list, feed, notification list) so
  // the Friends page / profile update without a manual reload.
  const previousCount = useRef<number | null>(null);
  useEffect(() => {
    if (data === undefined) return;
    if (previousCount.current !== null && data.count > previousCount.current) {
      for (const queryKey of SOCIAL_QUERY_KEYS) {
        queryClient.invalidateQueries({ queryKey });
      }
    }
    previousCount.current = data.count;
  }, [data, queryClient]);

  return (
    <Link
      href="/notifications"
      aria-label="Notifications"
      className={cn(
        'relative rounded-full p-2 text-neutral-300 hover:bg-neutral-800 hover:text-white',
        pathname === '/notifications' && 'text-white',
      )}
    >
      <Bell className="h-5 w-5" />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
