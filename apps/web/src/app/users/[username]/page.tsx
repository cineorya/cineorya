'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { ProfileView } from '@/components/profile/profile-view';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();

  const profileQuery = useQuery({
    queryKey: ['public-profile', params.username],
    queryFn: () => api.getPublicProfile(params.username),
  });

  if (profileQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (profileQuery.isError) {
    const notFound =
      profileQuery.error instanceof ApiError &&
      profileQuery.error.status === 404;
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <ErrorState
          message={
            notFound
              ? `No user found with username "${params.username}".`
              : 'Failed to load this profile.'
          }
        />
      </div>
    );
  }

  const { data } = profileQuery;
  if (!data) return null;

  return (
    <ProfileView
      username={data.user.username}
      avatarUrl={data.user.avatarUrl}
      createdAt={data.user.createdAt}
      favoriteGenreIds={data.user.favoriteGenreIds}
      stats={data.stats}
      favoriteMovies={data.favoriteMovies}
      recentRatings={data.recentRatings}
      recentlyWatched={data.recentlyWatched}
    />
  );
}
