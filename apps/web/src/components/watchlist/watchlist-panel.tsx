'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, Trash2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WatchStatus } from '@/types/watchlist';
import { cn } from '@/lib/utils';

const STATUS_OPTIONS: { value: WatchStatus; label: string }[] = [
  { value: 'PLANNED', label: 'Want to Watch' },
  { value: 'WATCHING', label: 'Watching' },
  { value: 'WATCHED', label: 'Watched' },
];

export function WatchlistPanel({
  tmdbId,
  mediaType,
}: {
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { isAuthenticated, loading: authLoading } = useAuth();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const itemQuery = useQuery({
    queryKey: ['watchlist-item', mediaType, tmdbId],
    queryFn: () => api.getWatchlistItem(tmdbId, mediaType),
    enabled: isAuthenticated,
  });
  const existingItem = itemQuery.data?.item ?? null;

  const [status, setStatus] = useState<WatchStatus>('PLANNED');
  const [season, setSeason] = useState('');
  const [episode, setEpisode] = useState('');

  useEffect(() => {
    if (existingItem) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus(existingItem.status);
      setSeason(existingItem.currentSeason ? String(existingItem.currentSeason) : '');
      setEpisode(existingItem.currentEpisode ? String(existingItem.currentEpisode) : '');
    }
  }, [existingItem]);

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: ['watchlist-item', mediaType, tmdbId],
    });
    queryClient.invalidateQueries({ queryKey: ['watchlist'] });
    // Profile's watched/watching/planned counts and "recently watched" list
    // are derived from this same data.
    queryClient.invalidateQueries({ queryKey: ['public-profile'] });
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        tmdbId,
        mediaType,
        status,
        ...(mediaType === 'TV' && status === 'WATCHING'
          ? {
              currentSeason: season ? Number(season) : undefined,
              currentEpisode: episode ? Number(episode) : undefined,
            }
          : {}),
      };
      return existingItem
        ? api.updateWatchlistItem(existingItem.id, payload)
        : api.addToWatchlist(payload);
    },
    onSuccess: () => {
      invalidate();
      setIsOpen(false);
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => api.removeFromWatchlist(existingItem!.id),
    onSuccess: () => {
      setStatus('PLANNED');
      setSeason('');
      setEpisode('');
      invalidate();
      setIsOpen(false);
    },
  });

  const isSaving = saveMutation.isPending || removeMutation.isPending;
  const mutationError = saveMutation.error || removeMutation.error;

  if (!isOpen) {
    return (
      <Button
        variant={existingItem ? 'secondary' : 'outline'}
        onClick={() => setIsOpen(true)}
        disabled={authLoading}
      >
        {existingItem ? (
          <BookmarkCheck className="h-4 w-4" />
        ) : (
          <Bookmark className="h-4 w-4" />
        )}
        {existingItem ? 'In Watchlist' : 'Add to Watchlist'}
      </Button>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-neutral-800 bg-neutral-900 p-5">
      {!isAuthenticated ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-neutral-300">
            You need to log in to use your watchlist.
          </p>
          <div className="flex gap-2">
            <Link
              href={`/login?redirect=${encodeURIComponent(pathname)}`}
              className="inline-flex h-8 items-center justify-center rounded-md bg-red-600 px-3 text-sm font-medium text-white hover:bg-red-500"
            >
              Log in
            </Link>
            <Button variant="outline" size="sm" onClick={() => setIsOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="text-sm font-semibold text-white">
            {existingItem ? 'Update watchlist' : 'Add to watchlist'}
          </h3>

          <div className="flex flex-col gap-2">
            {STATUS_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={isSaving}
                onClick={() => setStatus(option.value)}
                className={cn(
                  'rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors',
                  status === option.value
                    ? 'border-red-600 bg-red-600/10 text-white'
                    : 'border-neutral-700 text-neutral-300 hover:bg-neutral-800',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {mediaType === 'TV' && status === 'WATCHING' && (
            <div className="flex gap-3">
              <div className="flex flex-1 flex-col gap-1.5">
                <label
                  htmlFor="watchlist-season"
                  className="text-xs font-medium text-neutral-400"
                >
                  Season
                </label>
                <Input
                  id="watchlist-season"
                  type="number"
                  min={1}
                  value={season}
                  disabled={isSaving}
                  onChange={(e) => setSeason(e.target.value)}
                />
              </div>
              <div className="flex flex-1 flex-col gap-1.5">
                <label
                  htmlFor="watchlist-episode"
                  className="text-xs font-medium text-neutral-400"
                >
                  Episode
                </label>
                <Input
                  id="watchlist-episode"
                  type="number"
                  min={1}
                  value={episode}
                  disabled={isSaving}
                  onChange={(e) => setEpisode(e.target.value)}
                />
              </div>
            </div>
          )}

          {mutationError && (
            <p className="text-sm text-red-400">
              {mutationError instanceof ApiError
                ? mutationError.message
                : 'Failed to update your watchlist.'}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={isSaving}
              onClick={() => saveMutation.mutate()}
            >
              {existingItem ? 'Update' : 'Save'}
            </Button>
            {existingItem && (
              <Button
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => removeMutation.mutate()}
              >
                <Trash2 className="h-4 w-4" />
                Remove from Watchlist
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              disabled={isSaving}
              onClick={() => setIsOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
