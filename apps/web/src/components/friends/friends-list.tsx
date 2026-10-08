'use client';

import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { User as UserIcon, UserX } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Friend } from '@/types/friends';

function FriendRow({ friend }: { friend: Friend }) {
  const queryClient = useQueryClient();

  const removeMutation = useMutation({
    mutationFn: () => api.removeFriendship(friend.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({
        queryKey: ['friendship-status', friend.username],
      });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/40 p-3">
      <Link href={`/users/${friend.username}`} className="flex items-center gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
          {friend.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={friend.avatarUrl}
              alt={friend.username}
              className="h-full w-full object-cover"
            />
          ) : (
            <UserIcon className="h-4 w-4 text-neutral-500" />
          )}
        </div>
        <span className="text-sm font-medium text-neutral-100 hover:text-white">
          {friend.username}
        </span>
      </Link>
      <div className="flex items-center gap-3">
        <Link
          href={`/users/${friend.username}`}
          className="text-xs font-medium text-neutral-400 hover:text-white"
        >
          View Profile
        </Link>
        <Button
          variant="outline"
          size="sm"
          disabled={removeMutation.isPending}
          onClick={() => removeMutation.mutate()}
        >
          <UserX className="h-4 w-4" />
          Remove Friend
        </Button>
      </div>
    </div>
  );
}

export function FriendsList({ friends }: { friends: Friend[] }) {
  if (friends.length === 0) {
    return <p className="text-sm text-neutral-500">You have no friends yet.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {friends.map((friend) => (
        <FriendRow key={friend.id} friend={friend} />
      ))}
    </div>
  );
}
