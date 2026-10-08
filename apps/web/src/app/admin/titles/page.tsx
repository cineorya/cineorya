'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { AdminGuard } from '@/components/admin/admin-guard';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AdminTitle } from '@/types/admin';
import { cn } from '@/lib/utils';

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timeout);
  }, [value, delayMs]);
  return debounced;
}

function ImportTitleForm() {
  const queryClient = useQueryClient();
  const [tmdbId, setTmdbId] = useState('');
  const [mediaType, setMediaType] = useState<'MOVIE' | 'TV'>('MOVIE');

  const importMutation = useMutation({
    mutationFn: () => api.importAdminTitle(Number(tmdbId), mediaType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'titles'] });
      setTmdbId('');
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (tmdbId) importMutation.mutate();
      }}
      className="flex flex-wrap items-end gap-3 rounded-lg border border-neutral-800 bg-neutral-900/40 p-4"
    >
      <div className="flex flex-col gap-1">
        <label className="text-xs text-neutral-500" htmlFor="import-tmdb-id">
          TMDB ID
        </label>
        <Input
          id="import-tmdb-id"
          className="w-36"
          placeholder="e.g. 157336"
          value={tmdbId}
          onChange={(e) => setTmdbId(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-neutral-500" htmlFor="import-media-type">
          Type
        </label>
        <select
          id="import-media-type"
          value={mediaType}
          onChange={(e) => setMediaType(e.target.value as 'MOVIE' | 'TV')}
          className="h-10 rounded-md border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-100"
        >
          <option value="MOVIE">Movie</option>
          <option value="TV">TV Show</option>
        </select>
      </div>
      <Button type="submit" disabled={!tmdbId || importMutation.isPending}>
        {importMutation.isPending ? 'Importing…' : 'Import from TMDB'}
      </Button>
      {importMutation.isError && importMutation.error instanceof ApiError && (
        <p className="text-sm text-red-400">{importMutation.error.message}</p>
      )}
      {importMutation.isSuccess && (
        <p className="text-sm text-green-500">
          Imported &quot;{importMutation.data.title}&quot;.
        </p>
      )}
    </form>
  );
}

function TitleRow({ title }: { title: AdminTitle }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(title.title);

  const updateMutation = useMutation({
    mutationFn: () => api.updateAdminTitle(title.id, { title: editTitle }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'titles'] });
      setEditing(false);
    },
  });

  const href = `/${title.mediaType === 'MOVIE' ? 'movies' : 'tv'}/${title.tmdbId}`;
  const year = title.releaseDate ? new Date(title.releaseDate).getFullYear() : '—';

  return (
    <tr className="border-b border-neutral-800 align-top">
      <td className="p-3">
        <div className="h-16 w-11 overflow-hidden rounded bg-neutral-800">
          {title.posterPath && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={title.posterPath} alt={title.title} className="h-full w-full object-cover" />
          )}
        </div>
      </td>
      <td className="p-3 text-sm">
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
            className="flex flex-col gap-2"
          >
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={updateMutation.isPending}>
                Save
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditing(false);
                  setEditTitle(title.title);
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Link href={href} className="font-medium text-neutral-100 hover:text-white">
            {title.title}
          </Link>
        )}
      </td>
      <td className="p-3 text-sm text-neutral-400">{title.mediaType}</td>
      <td className="p-3 text-sm text-neutral-400">{title.tmdbId}</td>
      <td className="p-3 text-sm text-neutral-400">{year}</td>
      <td className="p-3 text-sm text-neutral-300">{title.ratingsCount}</td>
      <td className="p-3 text-sm text-neutral-300">{title.watchlistCount}</td>
      <td className="p-3 text-sm text-neutral-300">{title.favoritesCount}</td>
      <td className="p-3">
        {!editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Edit
          </Button>
        )}
      </td>
    </tr>
  );
}

function AdminTitlesContent() {
  const [query, setQuery] = useState('');
  const [mediaType, setMediaType] = useState<'MOVIE' | 'TV' | ''>('');
  const [page, setPage] = useState(1);
  const debouncedQuery = useDebouncedValue(query.trim(), 400);

  const titlesQuery = useQuery({
    queryKey: ['admin', 'titles', debouncedQuery, mediaType, page],
    queryFn: () =>
      api.getAdminTitles({
        page,
        query: debouncedQuery || undefined,
        mediaType: mediaType || undefined,
      }),
  });

  const filters: { value: 'MOVIE' | 'TV' | ''; label: string }[] = [
    { value: '', label: 'All' },
    { value: 'MOVIE', label: 'Movies' },
    { value: 'TV', label: 'TV Shows' },
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Manage Titles</h1>

      <ImportTitleForm />

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search by title…"
          className="max-w-xs"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        <div className="flex gap-2">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => {
                setMediaType(f.value);
                setPage(1);
              }}
              className={cn(
                'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                mediaType === f.value
                  ? 'bg-red-600 text-white'
                  : 'bg-neutral-800 text-neutral-400 hover:text-white',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {titlesQuery.isLoading && <Skeleton className="h-64 w-full" />}
      {titlesQuery.isError && <ErrorState message="Failed to load titles." />}

      {titlesQuery.data && titlesQuery.data.results.length === 0 && (
        <p className="py-12 text-center text-sm text-neutral-500">No titles found.</p>
      )}

      {titlesQuery.data && titlesQuery.data.results.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-neutral-800">
            <table className="w-full text-left">
              <thead className="bg-neutral-900/60 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="p-3">Poster</th>
                  <th className="p-3">Title</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">TMDB ID</th>
                  <th className="p-3">Year</th>
                  <th className="p-3">Ratings</th>
                  <th className="p-3">Watchlists</th>
                  <th className="p-3">Favorites</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {titlesQuery.data.results.map((title) => (
                  <TitleRow key={title.id} title={title} />
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={titlesQuery.data.page}
            totalPages={titlesQuery.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

export default function AdminTitlesPage() {
  return (
    <AdminGuard>
      <AdminTitlesContent />
    </AdminGuard>
  );
}
