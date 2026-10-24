'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Star, Trash2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { RatingSelector } from './rating-selector';

const CRITERIA: { key: 'plot' | 'acting' | 'visuals' | 'music' | 'overall'; label: string }[] = [
  { key: 'plot', label: 'Plot' },
  { key: 'acting', label: 'Acting' },
  { key: 'visuals', label: 'Visuals' },
  { key: 'music', label: 'Music' },
  { key: 'overall', label: 'Overall' },
];

const DEFAULT_SCORES = {
  plot: 7,
  acting: 7,
  visuals: 7,
  music: 7,
  overall: 7,
};

export function RatingPanel({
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

  const myRatingQuery = useQuery({
    queryKey: ['my-rating', mediaType, tmdbId],
    queryFn: () => api.getMyRating(tmdbId, mediaType),
    enabled: isAuthenticated,
  });
  const existingRating = myRatingQuery.data?.rating ?? null;

  const [scores, setScores] = useState(DEFAULT_SCORES);
  const [review, setReview] = useState('');
  const [containsSpoiler, setContainsSpoiler] = useState(false);

  useEffect(() => {
    // Prefill the form once the user's existing rating arrives asynchronously.
    if (existingRating) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setScores({
        plot: existingRating.plot,
        acting: existingRating.acting,
        visuals: existingRating.visuals,
        music: existingRating.music,
        overall: existingRating.overall,
      });
      setReview(existingRating.review ?? '');
      setContainsSpoiler(existingRating.containsSpoiler);
    }
  }, [existingRating]);

  const invalidateRatingQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['my-rating', mediaType, tmdbId] });
    // RatingSection (the "Cineorya Rating" summary + Reviews list below)
    // queries with a lowercase mediaType ('movie'/'tv', matching the URL
    // path segment), while this panel's own prop is uppercase ('MOVIE'/
    // 'TV', matching the Prisma enum) — React Query keys match exactly, so
    // invalidating only the uppercase key silently misses RatingSection's
    // cache entirely and it never refreshes until a hard page reload.
    const lowerMediaType = mediaType.toLowerCase();
    queryClient.invalidateQueries({ queryKey: ['rating-summary', mediaType, tmdbId] });
    queryClient.invalidateQueries({ queryKey: ['rating-summary', lowerMediaType, tmdbId] });
    queryClient.invalidateQueries({ queryKey: ['public-ratings', mediaType, tmdbId] });
    queryClient.invalidateQueries({ queryKey: ['public-ratings', lowerMediaType, tmdbId] });
    // The profile page's Average Rating / recent ratings are derived from
    // this same data — without this, they'd stay stale until a hard refresh.
    queryClient.invalidateQueries({ queryKey: ['public-profile'] });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      api.rate({
        tmdbId,
        mediaType,
        review: review.trim() || undefined,
        containsSpoiler,
        ...scores,
      }),
    onSuccess: () => {
      invalidateRatingQueries();
      setIsOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      api.updateRating(existingRating!.id, {
        review: review.trim() || undefined,
        containsSpoiler,
        ...scores,
      }),
    onSuccess: () => {
      invalidateRatingQueries();
      setIsOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteRating(existingRating!.id),
    onSuccess: () => {
      setScores(DEFAULT_SCORES);
      setReview('');
      setContainsSpoiler(false);
      invalidateRatingQueries();
      setIsOpen(false);
    },
  });

  const isSaving =
    saveMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
  const mutationError = saveMutation.error || updateMutation.error || deleteMutation.error;

  if (!isOpen) {
    return (
      <Button
        variant="primary"
        onClick={() => setIsOpen(true)}
        disabled={authLoading}
      >
        <Star className="h-4 w-4" />
        {existingRating ? 'Edit Rating' : 'Rate'}
      </Button>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-neutral-800 bg-neutral-900 p-5">
      {!isAuthenticated ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-neutral-300">
            You need to log in to rate this title.
          </p>
          <div className="flex gap-2">
            <Link
              href={`/login?redirect=${encodeURIComponent(pathname)}`}
              className="inline-flex h-8 items-center justify-center rounded-md bg-red-600 px-3 text-sm font-medium text-white hover:bg-red-500"
            >
              Log in
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="text-sm font-semibold text-white">
            {existingRating ? 'Edit your rating' : 'Rate this title'}
          </h3>

          <div className="flex flex-col gap-3">
            {CRITERIA.map(({ key, label }) => (
              <RatingSelector
                key={key}
                label={label}
                value={scores[key]}
                onChange={(value) =>
                  setScores((prev) => ({ ...prev, [key]: value }))
                }
                disabled={isSaving}
              />
            ))}
          </div>

          <textarea
            placeholder="Write a review (optional)"
            value={review}
            onChange={(e) => setReview(e.target.value)}
            maxLength={2000}
            disabled={isSaving}
            rows={3}
            className="w-full rounded-md border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-red-500"
          />

          <label className="flex items-center gap-2 text-sm text-neutral-300">
            <input
              type="checkbox"
              checked={containsSpoiler}
              onChange={(e) => setContainsSpoiler(e.target.checked)}
              disabled={isSaving}
              className="h-4 w-4 rounded border-neutral-700 bg-neutral-950 text-red-600 focus:ring-red-500"
            />
            This review contains spoilers
          </label>

          {mutationError && (
            <p className="text-sm text-red-400">
              {mutationError instanceof ApiError
                ? mutationError.message
                : 'Failed to save your rating.'}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={isSaving}
              onClick={() =>
                existingRating ? updateMutation.mutate() : saveMutation.mutate()
              }
            >
              {existingRating ? 'Update Rating' : 'Save Rating'}
            </Button>
            {existingRating && (
              <Button
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => deleteMutation.mutate()}
              >
                <Trash2 className="h-4 w-4" />
                Delete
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
