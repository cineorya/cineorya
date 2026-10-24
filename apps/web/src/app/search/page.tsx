'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search as SearchIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { CatalogGrid, CatalogGridSkeleton } from '@/components/catalog-grid';
import { PersonSearchCard } from '@/components/people/person-search-card';
import { ErrorState } from '@/components/error-state';
import { cn } from '@/lib/utils';

type Tab = 'all' | 'movie' | 'tv' | 'people';

const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Movies' },
  { value: 'tv', label: 'TV Shows' },
  { value: 'people', label: 'People' },
];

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
  const [tab, setTab] = useState<Tab>('all');
  const debouncedQuery = useDebouncedValue(query.trim(), 400);
  const hasQuery = debouncedQuery.length > 0;

  const titlesQuery = useQuery({
    queryKey: ['search', debouncedQuery],
    queryFn: () => api.search(debouncedQuery),
    enabled: hasQuery && tab !== 'people',
  });

  const peopleQuery = useQuery({
    queryKey: ['search-people', debouncedQuery],
    queryFn: () => api.searchPeople(debouncedQuery),
    enabled: hasQuery && (tab === 'people' || tab === 'all'),
  });

  const titleCards =
    tab === 'movie' || tab === 'tv'
      ? titlesQuery.data?.results.filter((card) => card.mediaType === tab)
      : titlesQuery.data?.results;

  const isLoading =
    (tab !== 'people' && titlesQuery.isLoading) ||
    ((tab === 'people' || tab === 'all') && peopleQuery.isLoading);
  const isError =
    (tab !== 'people' && titlesQuery.isError) ||
    ((tab === 'people' || tab === 'all') && peopleQuery.isError);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Search</h1>

      <div className="relative max-w-xl">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
        <Input
          autoFocus
          placeholder="Search movies, TV shows, and people…"
          className="pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={cn(
              'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
              tab === t.value
                ? 'bg-red-600 text-white'
                : 'bg-neutral-800 text-neutral-400 hover:text-white',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!hasQuery && (
        <p className="py-8 text-center text-neutral-500">
          Start typing to search Cineorya&apos;s catalog.
        </p>
      )}

      {hasQuery && isLoading && <CatalogGridSkeleton />}
      {hasQuery && isError && (
        <ErrorState message="Search failed. Please try again." />
      )}

      {hasQuery && !isLoading && !isError && (
        <div className="flex flex-col gap-10">
          {tab !== 'people' && titleCards && (
            <div className="flex flex-col gap-3">
              {tab === 'all' && (
                <h2 className="text-lg font-semibold text-white">
                  Movies &amp; TV Shows
                </h2>
              )}
              <CatalogGrid cards={titleCards} />
            </div>
          )}

          {(tab === 'people' || tab === 'all') && peopleQuery.data && (
            <div className="flex flex-col gap-3">
              {tab === 'all' && (
                <h2 className="text-lg font-semibold text-white">People</h2>
              )}
              {peopleQuery.data.results.length === 0 ? (
                <p className="py-8 text-center text-neutral-500">
                  No people match this search.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {peopleQuery.data.results.map((person) => (
                    <PersonSearchCard key={person.tmdbId} person={person} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
