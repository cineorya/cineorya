'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, User as UserIcon, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { FriendRequest } from '@/types/friends';

function invalidateFriendQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  username: string,
) {
  queryClient.invalidateQueries({ queryKey: ['friends'] });
  queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
  queryClient.invalidateQueries({ queryKey: ['friendship-status', username] });
  queryClient.invalidateQueries({ queryKey: ['feed'] });
}

// 404/400 here means the request no longer exists or is no longer pending
// (the other user cancelled it, or it was handled in another tab).
export function describeRequestError(error: Error): string {
  if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
    return 'This request is no longer available — it was cancelled or already handled.';
  }
  return error.message;
}

function RequestNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs text-red-400">
      {message}
    </p>
  );
}

function RequestAvatar({ username, avatarUrl }: { username: string; avatarUrl: string | null }) {
  return (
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
  );
}

export function IncomingRequestsList({ requests }: { requests: FriendRequest[] }) {
  const queryClient = useQueryClient();

  // On failure (most often: the request was already cancelled/handled
  // elsewhere, so the list on screen is stale) show why AND refresh the
  // lists so the stale row disappears. The message lives at list level —
  // not under the row — because that row is about to vanish. Previously
  // errors were swallowed and it looked like the click had worked.
  const [notice, setNotice] = useState<string | null>(null);
  const onError = (error: Error) => {
    setNotice(describeRequestError(error));
    queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
  };
  const acceptMutation = useMutation({
    mutationFn: (id: string) => api.acceptFriendRequest(id),
    onMutate: () => setNotice(null),
    onError,
  });
  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.rejectFriendRequest(id),
    onMutate: () => setNotice(null),
    onError,
  });

  if (requests.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        <RequestNotice message={notice} />
        <p className="text-sm text-neutral-500">No incoming requests.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <RequestNotice message={notice} />
      {requests.map((req) => (
        <div
          key={req.id}
          className="flex flex-col gap-2 rounded-lg border border-neutral-800 bg-neutral-900/40 p-3"
        >
          <div className="flex items-center justify-between gap-3">
            <RequestAvatar username={req.username} avatarUrl={req.avatarUrl} />
            <div className="flex gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={acceptMutation.isPending || rejectMutation.isPending}
                onClick={() =>
                  acceptMutation.mutate(req.id, {
                    onSuccess: () => invalidateFriendQueries(queryClient, req.username),
                  })
                }
              >
                <Check className="h-4 w-4" />
                Accept
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={acceptMutation.isPending || rejectMutation.isPending}
                onClick={() =>
                  rejectMutation.mutate(req.id, {
                    onSuccess: () => invalidateFriendQueries(queryClient, req.username),
                  })
                }
              >
                <X className="h-4 w-4" />
                Reject
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function OutgoingRequestsList({ requests }: { requests: FriendRequest[] }) {
  const queryClient = useQueryClient();

  const [notice, setNotice] = useState<string | null>(null);
  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.removeFriendship(id),
    onMutate: () => setNotice(null),
    onError: (error: Error) => {
      setNotice(describeRequestError(error));
      queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
    },
  });

  if (requests.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        <RequestNotice message={notice} />
        <p className="text-sm text-neutral-500">No sent requests.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <RequestNotice message={notice} />
      {requests.map((req) => (
        <div
          key={req.id}
          className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/40 p-3"
        >
          <RequestAvatar username={req.username} avatarUrl={req.avatarUrl} />
          <div className="flex items-center gap-3">
            <span className="text-xs text-neutral-500">Pending</span>
            <Button
              variant="outline"
              size="sm"
              disabled={cancelMutation.isPending}
              onClick={() =>
                cancelMutation.mutate(req.id, {
                  onSuccess: () => invalidateFriendQueries(queryClient, req.username),
                })
              }
            >
              Cancel
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
