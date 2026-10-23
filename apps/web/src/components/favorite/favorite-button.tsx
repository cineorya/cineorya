'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';

export function FavoriteButton({
  tmdbId,
  mediaType,
}: {
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
}) {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const favoriteQuery = useQuery({
    queryKey: ['my-favorite', mediaType, tmdbId],
    queryFn: () => api.getMyFavorite(tmdbId, mediaType),
    enabled: isAuthenticated,
  });
  const isFavorite = !!favoriteQuery.data?.favorite;

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: ['my-favorite', mediaType, tmdbId],
    });
    // Profile's favorites list/count would otherwise stay stale.
    queryClient.invalidateQueries({ queryKey: ['public-profile'] });
  };

  const addMutation = useMutation({
    mutationFn: () => api.addFavorite(tmdbId, mediaType),
    onSuccess: invalidate,
  });

  const removeMutation = useMutation({
    mutationFn: () => api.removeFavorite(tmdbId, mediaType),
    onSuccess: invalidate,
  });

  const isPending = addMutation.isPending || removeMutation.isPending;

  if (!isAuthenticated) {
    return (
      <Link
        href={`/login?redirect=${encodeURIComponent(pathname)}`}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-neutral-700 px-4 text-sm font-medium text-neutral-200 hover:bg-neutral-800"
      >
        <Heart className="h-4 w-4" />
        Add to Favorites
      </Link>
    );
  }

  return (
    <Button
      variant={isFavorite ? 'secondary' : 'outline'}
      disabled={authLoading || favoriteQuery.isLoading || isPending}
      title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
      onClick={() =>
        isFavorite ? removeMutation.mutate() : addMutation.mutate()
      }
    >
      <Heart className={isFavorite ? 'h-4 w-4 fill-current text-red-500' : 'h-4 w-4'} />
      {isFavorite ? 'In Favorites' : 'Add to Favorites'}
    </Button>
  );
}
