'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { User as UserIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { AdminGuard } from '@/components/admin/admin-guard';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AdminUserSummary } from '@/types/admin';
import { Role } from '@/types/auth';

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timeout);
  }, [value, delayMs]);
  return debounced;
}

function UserRow({ user, currentUserId }: { user: AdminUserSummary; currentUserId: string }) {
  const queryClient = useQueryClient();
  const isSelf = user.id === currentUserId;

  const roleMutation = useMutation({
    mutationFn: (role: Role) => api.updateAdminUserRole(user.id, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteAdminUser(user.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  const handleDelete = () => {
    if (window.confirm(`Delete user "${user.username}"? This cannot be undone.`)) {
      deleteMutation.mutate();
    }
  };

  return (
    <tr className="border-b border-neutral-800">
      <td className="p-3">
        <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt={user.username} className="h-full w-full object-cover" />
          ) : (
            <UserIcon className="h-4 w-4 text-neutral-500" />
          )}
        </div>
      </td>
      <td className="p-3 text-sm">
        <Link href={`/users/${user.username}`} className="font-medium text-neutral-100 hover:text-white">
          {user.username}
        </Link>
      </td>
      <td className="p-3 text-sm text-neutral-400">{user.email}</td>
      <td className="p-3">
        <select
          value={user.role}
          disabled={isSelf || roleMutation.isPending}
          onChange={(e) => roleMutation.mutate(e.target.value as Role)}
          className="rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm text-neutral-100 disabled:opacity-50"
        >
          <option value="USER">USER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
      </td>
      <td className="p-3 text-sm text-neutral-400">
        {new Date(user.createdAt).toLocaleDateString()}
      </td>
      <td className="p-3 text-sm text-neutral-300">{user.ratingsCount}</td>
      <td className="p-3 text-sm text-neutral-300">{user.watchlistCount}</td>
      <td className="p-3">
        <Button
          variant="outline"
          size="sm"
          disabled={isSelf || deleteMutation.isPending}
          title={isSelf ? 'You cannot delete your own account' : undefined}
          onClick={handleDelete}
        >
          Delete
        </Button>
      </td>
    </tr>
  );
}

function AdminUsersContent() {
  const { user: currentUser } = useAuth();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [page, setPage] = useState(1);
  const debouncedQuery = useDebouncedValue(query.trim(), 400);

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', debouncedQuery, role, page],
    queryFn: () =>
      api.getAdminUsers({
        page,
        query: debouncedQuery || undefined,
        role: role || undefined,
      }),
  });

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Manage Users</h1>

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search by username or email…"
          className="max-w-xs"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Role | '');
            setPage(1);
          }}
          className="rounded-md border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-100"
        >
          <option value="">All roles</option>
          <option value="USER">USER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
      </div>

      {usersQuery.isLoading && <Skeleton className="h-64 w-full" />}
      {usersQuery.isError && <ErrorState message="Failed to load users." />}

      {usersQuery.data && usersQuery.data.results.length === 0 && (
        <p className="py-12 text-center text-sm text-neutral-500">No users found.</p>
      )}

      {usersQuery.data && usersQuery.data.results.length > 0 && currentUser && (
        <>
          <div className="overflow-x-auto rounded-lg border border-neutral-800">
            <table className="w-full text-left">
              <thead className="bg-neutral-900/60 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="p-3">Avatar</th>
                  <th className="p-3">Username</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Joined</th>
                  <th className="p-3">Ratings</th>
                  <th className="p-3">Watchlist</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {usersQuery.data.results.map((user) => (
                  <UserRow key={user.id} user={user} currentUserId={currentUser.id} />
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={usersQuery.data.page}
            totalPages={usersQuery.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <AdminGuard>
      <AdminUsersContent />
    </AdminGuard>
  );
}
