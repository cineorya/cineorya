'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search as SearchIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { CatalogGrid, CatalogGridSkeleton } from '@/components/catalog-grid';
import { ErrorState } from '@/components/error-state';

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timeout);
  }, [value, delayMs]);

  return debounced;
}

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim(), 400);

  const searchQuery = useQuery({
    queryKey: ['search', debouncedQuery],
    queryFn: () => api.search(debouncedQuery),
    enabled: debouncedQuery.length > 0,
  });

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Search</h1>

      <div className="relative max-w-xl">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
        <Input
          autoFocus
          placeholder="Search movies and TV shows…"
          className="pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {!debouncedQuery && (
        <p className="py-8 text-center text-neutral-500">
          Start typing to search Cineorya&apos;s catalog.
        </p>
      )}

      {debouncedQuery && searchQuery.isLoading && <CatalogGridSkeleton />}
      {debouncedQuery && searchQuery.isError && (
        <ErrorState message="Search failed. Please try again." />
      )}
      {debouncedQuery && searchQuery.data && (
        <CatalogGrid cards={searchQuery.data.results} />
      )}
    </div>
  );
}
