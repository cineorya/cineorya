'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ProfileView } from '@/components/profile/profile-view';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { buttonVariants } from '@/components/ui/button';

export default function ProfilePage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();

  const profileQuery = useQuery({
    queryKey: ['public-profile', user?.username],
    queryFn: () => api.getPublicProfile(user!.username),
    enabled: isAuthenticated && !!user,
  });

  if (authLoading || (isAuthenticated && profileQuery.isLoading)) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-white">Your Profile</h1>
        <p className="text-neutral-400">
          Log in to see your profile, ratings and favorites.
        </p>
        <Link
          href={`/login?redirect=${encodeURIComponent('/profile')}`}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Log in
        </Link>
      </div>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <ErrorState message="Failed to load your profile." />
      </div>
    );
  }

  const { data } = profileQuery;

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
        <div className="flex gap-2">
          <Link
            href="/profile/edit"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Edit Profile
          </Link>
          <Link
            href="/settings"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Settings
          </Link>
        </div>
      }
    />
  );
}
