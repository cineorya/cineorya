'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { RatingBreakdown } from './rating-breakdown';
import { ReviewsList } from './reviews-list';
import { Skeleton } from '@/components/ui/skeleton';

export function RatingSection({
  tmdbId,
  mediaType,
}: {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
}) {
  const summaryQuery = useQuery({
    queryKey: ['rating-summary', mediaType, tmdbId],
    queryFn: () => api.getRatingSummary(mediaType, tmdbId),
  });

  const reviewsQuery = useQuery({
    queryKey: ['public-ratings', mediaType, tmdbId],
    queryFn: () => api.getPublicRatings(mediaType, tmdbId),
  });

  return (
    <div className="flex flex-col gap-6">
      {summaryQuery.isLoading && <Skeleton className="h-40 w-full" />}
      {summaryQuery.data && <RatingBreakdown summary={summaryQuery.data} />}

      <div>
        <h2 className="mb-4 text-xl font-semibold text-white">Reviews</h2>
        {reviewsQuery.isLoading && (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        )}
        {reviewsQuery.data && (
          <ReviewsList reviews={reviewsQuery.data.results} />
        )}
      </div>
    </div>
  );
}
