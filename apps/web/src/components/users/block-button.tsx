'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldOff, Shield } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';

export function BlockButton({ username }: { username: string }) {
  const queryClient = useQueryClient();

  const blockedQuery = useQuery({
    queryKey: ['blocked-users'],
    queryFn: api.getBlockedUsers,
  });
  const isBlocked = blockedQuery.data?.some((b) => b.username === username);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['blocked-users'] });
    queryClient.invalidateQueries({ queryKey: ['friendship-status', username] });
    queryClient.invalidateQueries({ queryKey: ['friends'] });
  };

  const blockMutation = useMutation({
    mutationFn: () => api.blockUser(username),
    onSuccess: invalidateAll,
  });
  const unblockMutation = useMutation({
    mutationFn: () => api.unblockUser(username),
    onSuccess: invalidateAll,
  });

  const isPending = blockMutation.isPending || unblockMutation.isPending;
  const error = blockMutation.error || unblockMutation.error;

  if (blockedQuery.isLoading) {
    return <div className="h-8 w-20 animate-pulse rounded-md bg-neutral-800" />;
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() =>
          isBlocked ? unblockMutation.mutate() : blockMutation.mutate()
        }
      >
        {isBlocked ? (
          <>
            <Shield className="h-4 w-4" />
            Unblock
          </>
        ) : (
          <>
            <ShieldOff className="h-4 w-4" />
            Block
          </>
        )}
      </Button>
      {error instanceof ApiError && (
        <p className="text-xs text-red-400">{error.message}</p>
      )}
    </div>
  );
}
