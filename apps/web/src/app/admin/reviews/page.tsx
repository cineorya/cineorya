'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { AdminGuard } from '@/components/admin/admin-guard';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AdminReview } from '@/types/admin';

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timeout);
  }, [value, delayMs]);
  return debounced;
}

function ReviewRow({ review }: { review: AdminReview }) {
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteAdminReview(review.ratingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
    },
  });

  const handleRemove = () => {
    if (window.confirm('Remove this review? The numeric rating will be kept.')) {
      deleteMutation.mutate();
    }
  };

  const href = `/${review.title.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${review.title.tmdbId}`;

  return (
    <tr className="border-b border-neutral-800 align-top">
      <td className="p-3 text-sm">
        <Link href={`/users/${review.user.username}`} className="font-medium text-neutral-100 hover:text-white">
          {review.user.username}
        </Link>
      </td>
      <td className="p-3 text-sm">
        <Link href={href} className="font-medium text-neutral-100 hover:text-white">
          {review.title.title}
        </Link>
      </td>
      <td className="p-3 text-sm text-neutral-300">{review.overall}/10</td>
      <td className="max-w-md p-3 text-sm text-neutral-400">{review.review}</td>
      <td className="p-3 text-sm text-neutral-500">
        {new Date(review.createdAt).toLocaleDateString()}
      </td>
      <td className="p-3">
        <Button
          variant="outline"
          size="sm"
          disabled={deleteMutation.isPending}
          onClick={handleRemove}
        >
          Remove Review
        </Button>
      </td>
    </tr>
  );
}

function AdminReviewsContent() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const debouncedQuery = useDebouncedValue(query.trim(), 400);

  const reviewsQuery = useQuery({
    queryKey: ['admin', 'reviews', debouncedQuery, page],
    queryFn: () => api.getAdminReviews({ page, query: debouncedQuery || undefined }),
  });

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Moderate Reviews</h1>

      <Input
        placeholder="Search by review text, username, or title…"
        className="max-w-md"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setPage(1);
        }}
      />

      {reviewsQuery.isLoading && <Skeleton className="h-64 w-full" />}
      {reviewsQuery.isError && <ErrorState message="Failed to load reviews." />}

      {reviewsQuery.data && reviewsQuery.data.results.length === 0 && (
        <p className="py-12 text-center text-sm text-neutral-500">No reviews found.</p>
      )}

      {reviewsQuery.data && reviewsQuery.data.results.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-neutral-800">
            <table className="w-full text-left">
              <thead className="bg-neutral-900/60 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="p-3">User</th>
                  <th className="p-3">Movie/TV</th>
                  <th className="p-3">Rating</th>
                  <th className="p-3">Review</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {reviewsQuery.data.results.map((review) => (
                  <ReviewRow key={review.ratingId} review={review} />
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={reviewsQuery.data.page}
            totalPages={reviewsQuery.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

export default function AdminReviewsPage() {
  return (
    <AdminGuard>
      <AdminReviewsContent />
    </AdminGuard>
  );
}
