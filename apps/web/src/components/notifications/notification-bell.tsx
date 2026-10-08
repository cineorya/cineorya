'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

export function NotificationBell() {
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();

  // Loaded once on mount (app open) and whenever React Query decides to
  // revalidate (window refocus, or an explicit invalidation after the user
  // marks something read/deletes it elsewhere) — no fixed-interval polling.
  const { data } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: api.getUnreadNotificationCount,
    enabled: isAuthenticated,
  });

  const count = data?.count ?? 0;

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
