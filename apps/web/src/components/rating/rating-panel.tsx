'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star, Trash2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAccessToken } from '@/lib/auth';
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
  const accessToken = useAccessToken();
  const queryClient = useQueryClient();

  const myRatingQuery = useQuery({
    queryKey: ['my-rating', mediaType, tmdbId],
    queryFn: () => api.getMyRating(tmdbId, accessToken!),
    enabled: !!accessToken,
  });
  const existingRating = myRatingQuery.data?.rating ?? null;

  const [scores, setScores] = useState(DEFAULT_SCORES);
  const [review, setReview] = useState('');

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
    }
  }, [existingRating]);

  const invalidateRatingQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['my-rating', mediaType, tmdbId] });
    queryClient.invalidateQueries({ queryKey: ['rating-summary', mediaType, tmdbId] });
    queryClient.invalidateQueries({ queryKey: ['public-ratings', mediaType, tmdbId] });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      api.rate(
        { tmdbId, mediaType, review: review.trim() || undefined, ...scores },
        accessToken!,
      ),
    onSuccess: () => {
      invalidateRatingQueries();
      setIsOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      api.updateRating(
        existingRating!.id,
        { review: review.trim() || undefined, ...scores },
        accessToken!,
      ),
    onSuccess: () => {
      invalidateRatingQueries();
      setIsOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteRating(existingRating!.id, accessToken!),
    onSuccess: () => {
      setScores(DEFAULT_SCORES);
      setReview('');
      invalidateRatingQueries();
      setIsOpen(false);
    },
  });

  const isSaving =
    saveMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
  const mutationError = saveMutation.error || updateMutation.error || deleteMutation.error;

  if (!isOpen) {
    return (
      <Button variant="primary" onClick={() => setIsOpen(true)}>
        <Star className="h-4 w-4" />
        {existingRating ? 'Edit Rating' : 'Rate'}
      </Button>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-neutral-800 bg-neutral-900 p-5">
      {!accessToken ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-neutral-300">
            You need to log in to rate this title.
          </p>
          <Button variant="outline" size="sm" onClick={() => setIsOpen(false)}>
            Close
          </Button>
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

          {mutationError && (
            <p className="text-sm text-red-400">
              {mutationError instanceof ApiError
                ? `Failed to save your rating (status ${mutationError.status}).`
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
