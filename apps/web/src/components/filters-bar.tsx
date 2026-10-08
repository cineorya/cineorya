import { Genre } from '@/types/catalog';
import { Select } from './ui/select';
import { Input } from './ui/input';

export interface CatalogFilters {
  genre?: number;
  year?: number;
  rating?: number;
}

export function FiltersBar({
  genres,
  filters,
  onChange,
}: {
  genres: Genre[];
  filters: CatalogFilters;
  onChange: (filters: CatalogFilters) => void;
}) {
  const currentYear = new Date().getFullYear();

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select
        value={filters.genre ?? ''}
        onChange={(e) =>
          onChange({
            ...filters,
            genre: e.target.value ? Number(e.target.value) : undefined,
          })
        }
      >
        <option value="">All genres</option>
        {genres.map((genre) => (
          <option key={genre.id} value={genre.id}>
            {genre.name}
          </option>
        ))}
      </Select>

      <Input
        type="number"
        placeholder="Year"
        className="w-28"
        min={1900}
        max={currentYear + 1}
        value={filters.year ?? ''}
        onChange={(e) =>
          onChange({
            ...filters,
            year: e.target.value ? Number(e.target.value) : undefined,
          })
        }
      />

      <Select
        value={filters.rating ?? ''}
        onChange={(e) =>
          onChange({
            ...filters,
            rating: e.target.value ? Number(e.target.value) : undefined,
          })
        }
      >
        <option value="">Any rating</option>
        {[9, 8, 7, 6, 5].map((rating) => (
          <option key={rating} value={rating}>
            {rating}+ rating
          </option>
        ))}
      </Select>
    </div>
  );
}
