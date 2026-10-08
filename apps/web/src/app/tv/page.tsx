'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { CatalogGrid, CatalogGridSkeleton } from '@/components/catalog-grid';
import { FiltersBar, CatalogFilters } from '@/components/filters-bar';
import { Pagination } from '@/components/pagination';
import { ErrorState } from '@/components/error-state';

export default function TvPage() {
  const [filters, setFilters] = useState<CatalogFilters>({});
  const [page, setPage] = useState(1);

  const genresQuery = useQuery({
    queryKey: ['genres'],
    queryFn: api.getGenres,
  });

  const tvQuery = useQuery({
    queryKey: ['discover', 'tv', filters, page],
    queryFn: () => api.discover({ mediaType: 'tv', ...filters, page }),
  });

  const handleFiltersChange = (next: CatalogFilters) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-white">TV Shows</h1>
        <FiltersBar
          genres={genresQuery.data?.tv ?? []}
          filters={filters}
          onChange={handleFiltersChange}
        />
      </div>

      {tvQuery.isLoading && <CatalogGridSkeleton />}
      {tvQuery.isError && <ErrorState message="Failed to load TV shows." />}
      {tvQuery.data && (
        <>
          <CatalogGrid cards={tvQuery.data.results} />
          <Pagination
            page={tvQuery.data.page}
            totalPages={tvQuery.data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
