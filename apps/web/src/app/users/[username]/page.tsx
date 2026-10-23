'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ProfileView } from '@/components/profile/profile-view';
import { FriendActionButton } from '@/components/friends/friend-action-button';
import { BlockButton } from '@/components/users/block-button';
import { ReportButton } from '@/components/report/report-button';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();
  const { user: currentUser, isAuthenticated } = useAuth();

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

  const isOwnProfile = currentUser?.username === data.user.username;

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
      headerActions={
        isAuthenticated && !isOwnProfile ? (
          <div className="flex items-center gap-2">
            <FriendActionButton username={data.user.username} />
            <BlockButton username={data.user.username} />
            <ReportButton
              targetType="USER"
              reportedUsername={data.user.username}
            />
          </div>
        ) : undefined
      }
    />
  );
}
