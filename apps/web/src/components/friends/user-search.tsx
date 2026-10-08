'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, User as UserIcon, UserPlus } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timeout);
  }, [value, delayMs]);
  return debounced;
}

function SearchResultRow({ username, avatarUrl }: { username: string; avatarUrl: string | null }) {
  const queryClient = useQueryClient();
  const statusQuery = useQuery({
    queryKey: ['friendship-status', username],
    queryFn: () => api.getFriendshipStatus(username),
  });

  const sendMutation = useMutation({
    mutationFn: () => api.sendFriendRequest(username),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friendship-status', username] });
      queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
    },
  });

  const status = statusQuery.data?.status;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/40 p-3">
      <Link href={`/users/${username}`} className="flex items-center gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={username} className="h-full w-full object-cover" />
          ) : (
            <UserIcon className="h-4 w-4 text-neutral-500" />
          )}
        </div>
        <span className="text-sm font-medium text-neutral-100 hover:text-white">
          {username}
        </span>
      </Link>

      <div className="flex items-center gap-2">
        {status === 'NONE' && (
          <Button
            variant="outline"
            size="sm"
            disabled={sendMutation.isPending}
            onClick={() => sendMutation.mutate()}
          >
            <UserPlus className="h-4 w-4" />
            Add Friend
          </Button>
        )}
        {status === 'PENDING_OUTGOING' && (
          <span className="text-xs text-neutral-500">Request sent</span>
        )}
        {status === 'PENDING_INCOMING' && (
          <span className="text-xs text-neutral-500">Sent you a request</span>
        )}
        {status === 'FRIENDS' && (
          <span className="text-xs text-green-500">Friends</span>
        )}
        <Link
          href={`/users/${username}`}
          className="text-xs font-medium text-neutral-400 hover:text-white"
        >
          View Profile
        </Link>
      </div>
      {sendMutation.error instanceof ApiError && (
        <p className="text-xs text-red-400">{sendMutation.error.message}</p>
      )}
    </div>
  );
}

export function UserSearch() {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim(), 400);

  const searchQuery = useQuery({
    queryKey: ['user-search', debouncedQuery],
    queryFn: () => api.searchUsers(debouncedQuery),
    enabled: debouncedQuery.length > 0,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
        <Input
          placeholder="Search users by username…"
          className="pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {debouncedQuery && searchQuery.isLoading && (
        <p className="text-sm text-neutral-500">Searching…</p>
      )}
      {debouncedQuery && searchQuery.data && searchQuery.data.length === 0 && (
        <p className="text-sm text-neutral-500">No users found.</p>
      )}
      {debouncedQuery && searchQuery.data && searchQuery.data.length > 0 && (
        <div className="flex flex-col gap-2">
          {searchQuery.data.map((result) => (
            <SearchResultRow
              key={result.username}
              username={result.username}
              avatarUrl={result.avatarUrl}
            />
          ))}
        </div>
      )}
    </div>
  );
}
