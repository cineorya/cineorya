'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { User as UserIcon } from 'lucide-react';
import { api, authApi, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { FormField } from '@/components/auth/form-field';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

function ChangePasswordSection() {
  const router = useRouter();
  const { logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => authApi.changePassword(currentPassword, newPassword),
    onSuccess: async () => {
      // The backend invalidates refreshTokenHash on a successful change —
      // every session (including this one) is logged out, so follow suit.
      await logout();
      router.push('/login');
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    mutation.mutate();
  };

  return (
    <section className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
      <h2 className="mb-4 text-lg font-semibold text-white">Change Password</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormField
          label="Current password"
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          disabled={mutation.isPending}
        />
        <FormField
          label="New password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          disabled={mutation.isPending}
        />
        <FormField
          label="Confirm new password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          disabled={mutation.isPending}
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Updating…' : 'Update Password'}
          </Button>
        </div>
      </form>
    </section>
  );
}

function BlockedUsersSection() {
  const queryClient = useQueryClient();
  const blockedQuery = useQuery({
    queryKey: ['blocked-users'],
    queryFn: api.getBlockedUsers,
  });

  const unblockMutation = useMutation({
    mutationFn: (username: string) => api.unblockUser(username),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blocked-users'] });
    },
  });

  return (
    <section className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
      <h2 className="mb-4 text-lg font-semibold text-white">Blocked Users</h2>
      {blockedQuery.isLoading && <Skeleton className="h-16 w-full" />}
      {blockedQuery.isError && (
        <p className="text-sm text-red-400">Failed to load blocked users.</p>
      )}
      {blockedQuery.data && blockedQuery.data.length === 0 && (
        <p className="text-sm text-neutral-400">
          You haven&apos;t blocked anyone.
        </p>
      )}
      {blockedQuery.data && blockedQuery.data.length > 0 && (
        <ul className="flex flex-col gap-3">
          {blockedQuery.data.map((blocked) => (
            <li
              key={blocked.username}
              className="flex items-center justify-between gap-3"
            >
              <Link
                href={`/users/${encodeURIComponent(blocked.username)}`}
                className="flex items-center gap-3"
              >
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
                  {blocked.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={blocked.avatarUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-4 w-4 text-neutral-500" />
                  )}
                </div>
                <span className="text-sm font-medium text-neutral-200 hover:text-white">
                  {blocked.username}
                </span>
              </Link>
              <Button
                variant="outline"
                size="sm"
                disabled={unblockMutation.isPending}
                onClick={() => unblockMutation.mutate(blocked.username)}
              >
                Unblock
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DeleteAccountSection() {
  const router = useRouter();
  const { logout } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => api.deleteAccount(password),
    onSuccess: async () => {
      await logout();
      router.push('/');
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) {
      setError('Enter your password to confirm.');
      return;
    }
    if (
      !window.confirm(
        'This permanently deletes your account and all your data. This cannot be undone. Continue?',
      )
    ) {
      return;
    }
    mutation.mutate();
  };

  return (
    <section className="rounded-lg border border-red-900/50 bg-red-950/10 p-6">
      <h2 className="mb-2 text-lg font-semibold text-red-400">Delete Account</h2>
      <p className="mb-4 text-sm text-neutral-400">
        This permanently deletes your account, ratings, reviews, watchlist,
        and friendships. This cannot be undone.
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormField
          label="Enter your password to confirm"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={mutation.isPending}
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div>
          <Button
            type="submit"
            variant="primary"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? 'Deleting…' : 'Delete My Account'}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default function SettingsPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <p className="text-neutral-400">Log in to view your settings.</p>
        <Link
          href={`/login?redirect=${encodeURIComponent('/settings')}`}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Log in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Settings</h1>
      <ChangePasswordSection />
      <BlockedUsersSection />
      <DeleteAccountSection />
    </div>
  );
}
