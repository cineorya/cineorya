'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { UserSearch } from '@/components/friends/user-search';
import { FriendsList } from '@/components/friends/friends-list';
import {
  IncomingRequestsList,
  OutgoingRequestsList,
} from '@/components/friends/request-lists';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type Tab = 'friends' | 'incoming' | 'outgoing';

export default function FriendsPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<Tab>('friends');

  const friendsQuery = useQuery({
    queryKey: ['friends'],
    queryFn: api.getFriends,
    enabled: isAuthenticated,
  });
  const incomingQuery = useQuery({
    queryKey: ['friend-requests', 'incoming'],
    queryFn: api.getIncomingFriendRequests,
    enabled: isAuthenticated,
  });
  // Our own pending requests leave this list when the other side rejects
  // or accepts them — rejections send no notification, so poll while there
  // is anything pending (incoming requests are covered by the bell).
  const outgoingQuery = useQuery({
    queryKey: ['friend-requests', 'outgoing'],
    queryFn: api.getOutgoingFriendRequests,
    enabled: isAuthenticated,
    refetchInterval: (q) => ((q.state.data?.length ?? 0) > 0 ? 10_000 : false),
    refetchOnWindowFocus: 'always',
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
        <h1 className="text-2xl font-bold text-white">Friends</h1>
        <p className="text-neutral-400">
          Log in to find friends and see their activity.
        </p>
        <Link
          href={`/login?redirect=${encodeURIComponent('/friends')}`}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Log in
        </Link>
      </div>
    );
  }

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: 'friends', label: 'Friends', count: friendsQuery.data?.length },
    { value: 'incoming', label: 'Incoming Requests', count: incomingQuery.data?.length },
    { value: 'outgoing', label: 'Sent Requests', count: outgoingQuery.data?.length },
  ];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-10 sm:px-6">
      <div>
        <h1 className="mb-4 text-2xl font-bold text-white">Find Friends</h1>
        <UserSearch />
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setTab(t.value)}
              className={cn(
                'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                tab === t.value
                  ? 'bg-red-600 text-white'
                  : 'bg-neutral-800 text-neutral-400 hover:text-white',
              )}
            >
              {t.label}
              {typeof t.count === 'number' ? ` (${t.count})` : ''}
            </button>
          ))}
        </div>

        {tab === 'friends' && (
          <>
            {friendsQuery.isLoading && <Skeleton className="h-24 w-full" />}
            {friendsQuery.isError && (
              <ErrorState message="Failed to load your friends." />
            )}
            {friendsQuery.data && <FriendsList friends={friendsQuery.data} />}
          </>
        )}

        {tab === 'incoming' && (
          <>
            {incomingQuery.isLoading && <Skeleton className="h-24 w-full" />}
            {incomingQuery.isError && (
              <ErrorState message="Failed to load incoming requests." />
            )}
            {incomingQuery.data && (
              <IncomingRequestsList requests={incomingQuery.data} />
            )}
          </>
        )}

        {tab === 'outgoing' && (
          <>
            {outgoingQuery.isLoading && <Skeleton className="h-24 w-full" />}
            {outgoingQuery.isError && (
              <ErrorState message="Failed to load sent requests." />
            )}
            {outgoingQuery.data && (
              <OutgoingRequestsList requests={outgoingQuery.data} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
