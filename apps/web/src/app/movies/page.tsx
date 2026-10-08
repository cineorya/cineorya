'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { CatalogGrid, CatalogGridSkeleton } from '@/components/catalog-grid';
import { FiltersBar, CatalogFilters } from '@/components/filters-bar';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';

export default function MoviesPage() {
  const [filters, setFilters] = useState<CatalogFilters>({});
  const [page, setPage] = useState(1);

  const genresQuery = useQuery({
    queryKey: ['genres'],
    queryFn: api.getGenres,
  });

  const moviesQuery = useQuery({
    queryKey: ['discover', 'movie', filters, page],
    queryFn: () =>
      api.discover({ mediaType: 'movie', ...filters, page }),
  });

  const handleFiltersChange = (next: CatalogFilters) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-white">Movies</h1>
        <FiltersBar
          genres={genresQuery.data?.movie ?? []}
          filters={filters}
          onChange={handleFiltersChange}
        />
      </div>

      {moviesQuery.isLoading && <CatalogGridSkeleton />}
      {moviesQuery.isError && (
        <ErrorState message="Failed to load movies." />
      )}
      {moviesQuery.data && (
        <>
          <CatalogGrid cards={moviesQuery.data.results} />
          <Pagination
            page={moviesQuery.data.page}
            totalPages={moviesQuery.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
