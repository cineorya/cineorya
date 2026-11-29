'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, UserCheck, Clock, UserX, Check, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';

const FRIENDSHIP_POLL_MS = 10_000;

export function FriendActionButton({ username }: { username: string }) {
  const queryClient = useQueryClient();

  // The other user can change this status at any moment (reject or accept
  // our request, cancel theirs, unfriend us). Rejections deliberately
  // create no notification, so nothing else would ever tell this tab —
  // poll while visible and always re-check on refocus, otherwise
  // "Request Sent" stayed on screen until a manual reload.
  const statusQuery = useQuery({
    queryKey: ['friendship-status', username],
    queryFn: () => api.getFriendshipStatus(username),
    refetchInterval: FRIENDSHIP_POLL_MS,
    refetchOnWindowFocus: 'always',
  });
  const status = statusQuery.data?.status;

  // The status endpoint only returns the status value; accepting/rejecting/
  // removing a friendship needs its id, so look it up from the matching
  // list only when that id is actually needed.
  const incomingQuery = useQuery({
    queryKey: ['friend-requests', 'incoming'],
    queryFn: api.getIncomingFriendRequests,
    enabled: status === 'PENDING_INCOMING',
  });
  const friendsQuery = useQuery({
    queryKey: ['friends'],
    queryFn: api.getFriends,
    enabled: status === 'FRIENDS',
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['friendship-status', username] });
    queryClient.invalidateQueries({ queryKey: ['friends'] });
    queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
  };

  const sendMutation = useMutation({
    mutationFn: () => api.sendFriendRequest(username),
    onSuccess: invalidateAll,
  });
  const acceptMutation = useMutation({
    mutationFn: (id: string) => api.acceptFriendRequest(id),
    onSuccess: invalidateAll,
  });
  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.rejectFriendRequest(id),
    onSuccess: invalidateAll,
  });
  const removeMutation = useMutation({
    mutationFn: (id: string) => api.removeFriendship(id),
    onSuccess: invalidateAll,
  });

  if (statusQuery.isLoading) {
    return <div className="h-10 w-32 animate-pulse rounded-md bg-neutral-800" />;
  }

  if (status === 'NONE' || !status) {
    return (
      <div className="flex flex-col gap-1">
        <Button
          variant="outline"
          disabled={sendMutation.isPending}
          onClick={() => sendMutation.mutate()}
        >
          <UserPlus className="h-4 w-4" />
          Add Friend
        </Button>
        {sendMutation.error instanceof ApiError && (
          <p className="text-xs text-red-400">{sendMutation.error.message}</p>
        )}
      </div>
    );
  }

  if (status === 'PENDING_OUTGOING') {
    return (
      <Button variant="outline" disabled>
        <Clock className="h-4 w-4" />
        Request Sent
      </Button>
    );
  }

  if (status === 'PENDING_INCOMING') {
    const incomingRequest = incomingQuery.data?.find(
      (req) => req.username === username,
    );
    const isPending = acceptMutation.isPending || rejectMutation.isPending;
    return (
      <div className="flex gap-2">
        <Button
          variant="primary"
          size="sm"
          disabled={!incomingRequest || isPending}
          onClick={() => incomingRequest && acceptMutation.mutate(incomingRequest.id)}
        >
          <Check className="h-4 w-4" />
          Accept
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!incomingRequest || isPending}
          onClick={() => incomingRequest && rejectMutation.mutate(incomingRequest.id)}
        >
          <X className="h-4 w-4" />
          Reject
        </Button>
      </div>
    );
  }

  // FRIENDS
  const friendEntry = friendsQuery.data?.find((f) => f.username === username);
  return (
    <div className="flex items-center gap-2">
      <span className="flex items-center gap-1.5 text-sm font-medium text-neutral-300">
        <UserCheck className="h-4 w-4 text-green-500" />
        Friends
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={!friendEntry || removeMutation.isPending}
        onClick={() => friendEntry && removeMutation.mutate(friendEntry.id)}
      >
        <UserX className="h-4 w-4" />
        Remove Friend
      </Button>
    </div>
  );
}
